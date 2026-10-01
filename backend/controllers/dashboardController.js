import prisma from '../config/db.js';
import { getGymSettings } from '../config/gymSettings.js';
import { getBalances, planState } from '../services/ledger.js';

const memberFields = {
  id: true,
  membershipId: true,
  fullName: true,
  phoneNumber: true,
  photoUrl: true,
  address: true,
  memberships: {
    where: { status: { not: 'cancelled' } },
    orderBy: { createdAt: 'desc' },
    take: 1
  }
};

// Everyone the owner should chase, from one pass over active members:
//  - plan needs renewing: ending within `windowDays`, or ended but not lapsed yet
//  - plan still running but money is owed (part-payment, extra charges)
// Lapsed members (ended > lapsedAfterDays ago) go to a separate "bring them back" list.
const buildAccountsView = async (gymOwnerId, windowDays) => {
  const [settings, members, balances] = await Promise.all([
    getGymSettings(gymOwnerId),
    prisma.member.findMany({ where: { gymOwnerId, isActive: true }, select: memberFields }),
    getBalances({ gymOwnerId })
  ]);

  const due = [];
  const lapsed = [];

  for (const m of members) {
    const plan = m.memberships[0];
    const { state, daysLeft } = planState(plan, settings, windowDays);
    const balance = balances.get(m.id)?.balance ?? 0;
    const needsRenewal = state === 'ending' || state === 'grace' || state === 'expired';

    const row = {
      id: m.id,
      membershipId: m.membershipId,
      fullName: m.fullName,
      phoneNumber: m.phoneNumber,
      photoUrl: m.photoUrl,
      address: m.address,
      planName: plan?.planName ?? null,
      planAmount: plan ? Number(plan.planAmount) : null,
      planDuration: plan?.planDuration ?? null,
      membershipEndDate: plan?.endDate ?? null,
      daysUntilExpiry: daysLeft,
      isExpired: daysLeft != null && daysLeft < 0,
      state,
      balance
    };

    if (state === 'lapsed') {
      lapsed.push(row);
    } else if (needsRenewal || balance > 0) {
      // What to ask for today: the next plan's fee if a renewal is due, plus
      // old dues (or minus advance credit).
      row.reason = needsRenewal ? (daysLeft < 0 ? 'expired' : 'ending') : 'dues';
      row.toCollect = Math.max((needsRenewal ? Number(plan.planAmount) : 0) + balance, 0);
      due.push(row);
    }
  }

  const rank = { expired: 0, ending: 1, dues: 2 };
  due.sort((a, b) => rank[a.reason] - rank[b.reason] || (a.daysUntilExpiry ?? 0) - (b.daysUntilExpiry ?? 0) || b.toCollect - a.toCollect);
  lapsed.sort((a, b) => b.daysUntilExpiry - a.daysUntilExpiry);

  return { settings, due, lapsed };
};

// Money in minus money given back.
const netCollected = async (where) => {
  const rows = await prisma.payment.groupBy({ by: ['kind'], where, _sum: { amount: true } });
  return rows.reduce((sum, r) => sum + (r.kind === 'refund' ? -1 : 1) * Number(r._sum.amount || 0), 0);
};

export const getDashboardStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    // Independent queries — run them together instead of one round trip at a time.
    const [totalMembers, activeMembers, todayAttendance, monthRevenue, view, recentPayments] = await Promise.all([
      prisma.member.count({ where: { gymOwnerId: req.gymOwnerId } }),
      prisma.member.count({ where: { gymOwnerId: req.gymOwnerId, isActive: true } }),
      prisma.attendance.count({
        where: { checkInTime: { gte: today }, member: { gymOwnerId: req.gymOwnerId } }
      }),
      netCollected({ paymentDate: { gte: firstDayOfMonth }, member: { gymOwnerId: req.gymOwnerId } }),
      buildAccountsView(req.gymOwnerId, 7),
      prisma.payment.findMany({
        where: { member: { gymOwnerId: req.gymOwnerId } },
        include: { member: { select: { id: true, fullName: true, membershipId: true } } },
        orderBy: { paymentDate: 'desc' },
        take: 5
      })
    ]);

    res.json({
      stats: {
        totalMembers,
        activeMembers,
        todayAttendance,
        monthRevenue,
        dueMembersCount: view.due.length,
        toCollectTotal: view.due.reduce((s, m) => s + m.toCollect, 0)
      },
      dueMembers: view.due.slice(0, 10),
      recentPayments
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
};

export const getDueMembers = async (req, res) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 7, 1), 90);
    const { due, lapsed, settings } = await buildAccountsView(req.gymOwnerId, days);
    res.json({ dueMembers: due, count: due.length, lapsed, settings });
  } catch (error) {
    console.error('Get due members error:', error);
    res.status(500).json({ error: 'Failed to fetch due members' });
  }
};
