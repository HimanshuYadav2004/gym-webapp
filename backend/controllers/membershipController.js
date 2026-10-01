import prisma from '../config/db.js';
import { getGymSettings } from '../config/gymSettings.js';
import { getBalance, parsePayments, smartStartDate } from '../services/ledger.js';

const ownerScope = (req) => (req.isSuperAdmin ? {} : { gymOwnerId: req.gymOwnerId });

export const createMembership = async (req, res) => {
  try {
    const { memberId, planName, planDuration, planAmount, startDate } = req.body;

    // Verify member exists (and belongs to this gym owner, unless super admin)
    const member = await prisma.member.findFirst({
      where: {
        id: memberId,
        ...ownerScope(req)
      }
    });

    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }

    // Calculate end date
    const start = new Date(startDate);
    const endDate = new Date(start);
    endDate.setDate(endDate.getDate() + parseInt(planDuration));

    const membership = await prisma.membership.create({
      data: {
        planName,
        planDuration: parseInt(planDuration),
        planAmount: parseFloat(planAmount),
        startDate: start,
        endDate,
        memberId
      }
    });

    res.status(201).json({
      message: 'Membership created successfully',
      membership
    });
  } catch (error) {
    console.error('Create membership error:', error);
    res.status(500).json({ error: 'Failed to create membership' });
  }
};

export const updateMembership = async (req, res) => {
  try {
    const { id } = req.params;
    const { planName, planDuration, planAmount, startDate, endDate, status } = req.body;

    const membership = await prisma.membership.findFirst({
      where: {
        id,
        member: { ...ownerScope(req) }
      }
    });

    if (!membership) {
      return res.status(404).json({ error: 'Membership not found' });
    }

    const updatedMembership = await prisma.membership.update({
      where: { id },
      data: {
        planName: planName ?? membership.planName,
        planDuration: planDuration !== undefined ? parseInt(planDuration) : membership.planDuration,
        planAmount: planAmount !== undefined ? parseFloat(planAmount) : membership.planAmount,
        startDate: startDate ? new Date(startDate) : membership.startDate,
        endDate: endDate ? new Date(endDate) : membership.endDate,
        status: status ?? membership.status
      }
    });

    res.json({
      message: 'Membership updated successfully',
      membership: updatedMembership
    });
  } catch (error) {
    console.error('Update membership error:', error);
    res.status(500).json({ error: 'Failed to update membership' });
  }
};

export const deleteMembership = async (req, res) => {
  try {
    const { id } = req.params;

    const membership = await prisma.membership.findFirst({
      where: {
        id,
        member: { ...ownerScope(req) }
      }
    });

    if (!membership) {
      return res.status(404).json({ error: 'Membership not found' });
    }

    await prisma.membership.delete({ where: { id } });

    res.json({ message: 'Membership deleted successfully' });
  } catch (error) {
    console.error('Delete membership error:', error);
    res.status(500).json({ error: 'Failed to delete membership' });
  }
};

// The prices this gym actually charges: the most recent price used for each
// plan name. Lets the Add Member flow pre-fill the gym's own prices without
// a separate settings screen.
export const getUsualPlans = async (req, res) => {
  try {
    const recent = await prisma.membership.findMany({
      where: { member: { gymOwnerId: req.gymOwnerId } },
      orderBy: { createdAt: 'desc' },
      select: { planName: true, planDuration: true, planAmount: true },
      take: 300
    });

    const byName = new Map();
    for (const m of recent) {
      const key = m.planName.trim().toLowerCase();
      if (!byName.has(key)) {
        byName.set(key, { planName: m.planName.trim(), planDuration: m.planDuration, planAmount: Number(m.planAmount), uses: 0 });
      }
      byName.get(key).uses += 1;
    }

    const plans = [...byName.values()].sort((a, b) => a.planDuration - b.planDuration);
    res.json({ plans });
  } catch (error) {
    console.error('Get usual plans error:', error);
    res.status(500).json({ error: 'Failed to fetch plans' });
  }
};

// Renew + collect in one step, in one transaction:
//  - start date: owner's pick, else the smart default (see smartStartDate)
//  - the previous plan is marked superseded so it drops off "fees due"
//  - optional re-joining fee, and any number of payments (split cash + UPI)
// Old dues or advance credit carry over automatically through the balance.
export const renewAndCollect = async (req, res) => {
  try {
    const { memberId, planName, planDuration, planAmount, startDate, rejoinFee } = req.body;

    const duration = parseInt(planDuration, 10);
    const price = parseFloat(planAmount);
    const fee = Math.round(Number(rejoinFee) * 100) / 100 || 0;

    if (!planName || !String(planName).trim() || !(duration > 0) || !(price >= 0)) {
      return res.status(400).json({ error: 'Plan name, length and price are required' });
    }
    if (fee < 0) {
      return res.status(400).json({ error: 'Fee cannot be negative' });
    }

    let payments;
    try {
      payments = parsePayments(req.body);
    } catch (e) {
      return res.status(400).json({ error: e.message });
    }

    const member = await prisma.member.findFirst({
      where: { id: memberId, ...ownerScope(req) },
      include: { memberships: { where: { status: { not: 'cancelled' } }, orderBy: { createdAt: 'desc' }, take: 1 } }
    });

    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }

    const settings = await getGymSettings(member.gymOwnerId);
    const current = member.memberships[0];
    const start = startDate ? new Date(startDate) : smartStartDate(current, settings);
    const end = new Date(start);
    end.setDate(end.getDate() + duration);

    const ops = [];
    if (current && current.status === 'active') {
      ops.push(prisma.membership.update({ where: { id: current.id }, data: { status: 'expired' } }));
    }
    const createIndex = ops.length;
    ops.push(
      prisma.membership.create({
        data: { planName: String(planName).trim(), planDuration: duration, planAmount: price, startDate: start, endDate: end, memberId }
      })
    );
    if (fee > 0) {
      ops.push(prisma.charge.create({ data: { memberId, kind: 'admission', amount: fee, description: 'Re-joining fee' } }));
    }
    for (const p of payments) {
      ops.push(prisma.payment.create({ data: { ...p, memberId, remarks: `Renewal — ${String(planName).trim()}` } }));
    }
    // Someone renewing is back — reactivate them if they'd been marked inactive.
    if (!member.isActive) {
      ops.push(prisma.member.update({ where: { id: memberId }, data: { isActive: true } }));
    }

    const results = await prisma.$transaction(ops);
    res.status(201).json({ message: 'Membership renewed', membership: results[createIndex], account: await getBalance(memberId) });
  } catch (error) {
    console.error('Renew and collect error:', error);
    res.status(500).json({ error: 'Failed to renew membership' });
  }
};

// Pause a plan for N days (travel, injury): the end date moves out by N.
export const pauseMembership = async (req, res) => {
  try {
    const days = parseInt(req.body.days, 10);
    const membership = await prisma.membership.findFirst({
      where: { id: req.params.id, member: { ...ownerScope(req) } },
      include: { member: { select: { gymOwnerId: true } } }
    });
    if (!membership) {
      return res.status(404).json({ error: 'Plan not found' });
    }
    if (!(days > 0)) {
      return res.status(400).json({ error: 'Enter how many days to pause' });
    }

    const settings = await getGymSettings(membership.member.gymOwnerId);
    if (membership.pausedDays + days > settings.freezeMaxDays) {
      const left = Math.max(settings.freezeMaxDays - membership.pausedDays, 0);
      return res.status(400).json({ error: left ? `This plan can be paused for ${left} more day${left === 1 ? '' : 's'}` : 'This plan has used all its pause days' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (new Date(membership.endDate) < today) {
      return res.status(400).json({ error: 'This plan has already ended — renew it instead' });
    }
    const from = req.body.from ? new Date(req.body.from) : today;
    const until = new Date(from);
    until.setDate(until.getDate() + days);
    const endDate = new Date(membership.endDate);
    endDate.setDate(endDate.getDate() + days);

    const updated = await prisma.membership.update({
      where: { id: membership.id },
      data: { pausedFrom: from, pausedUntil: until, pausedDays: membership.pausedDays + days, endDate }
    });
    res.json({ message: 'Plan paused', membership: updated });
  } catch (error) {
    console.error('Pause membership error:', error);
    res.status(500).json({ error: 'Failed to pause the plan' });
  }
};

// End a pause early: give back the unused pause days.
export const resumeMembership = async (req, res) => {
  try {
    const membership = await prisma.membership.findFirst({ where: { id: req.params.id, member: { ...ownerScope(req) } } });
    if (!membership) {
      return res.status(404).json({ error: 'Plan not found' });
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (!membership.pausedUntil || new Date(membership.pausedUntil) <= today) {
      return res.status(400).json({ error: 'This plan is not paused' });
    }
    const pausedStart = new Date(Math.max(new Date(membership.pausedFrom).getTime(), today.getTime()));
    const unused = Math.round((new Date(membership.pausedUntil) - pausedStart) / (24 * 60 * 60 * 1000));
    const endDate = new Date(membership.endDate);
    endDate.setDate(endDate.getDate() - unused);

    const updated = await prisma.membership.update({
      where: { id: membership.id },
      data: { pausedUntil: today, pausedDays: Math.max(membership.pausedDays - unused, 0), endDate }
    });
    res.json({ message: 'Plan resumed', membership: updated });
  } catch (error) {
    console.error('Resume membership error:', error);
    res.status(500).json({ error: 'Failed to resume the plan' });
  }
};
