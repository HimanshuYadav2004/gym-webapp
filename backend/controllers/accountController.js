import prisma from '../config/db.js';
import { getGymSettings, normalizeSettings } from '../config/gymSettings.js';
import { getBalance, PAYMENT_METHODS } from '../services/ledger.js';

const ownerScope = (req) => (req.isSuperAdmin ? {} : { gymOwnerId: req.gymOwnerId });

const findMember = (req, memberId) => prisma.member.findFirst({ where: { id: memberId, ...ownerScope(req) } });

/* ---------------- Gym settings ---------------- */

export const getSettings = async (req, res) => {
  try {
    res.json({ settings: await getGymSettings(req.gymOwnerId) });
  } catch (error) {
    console.error('Get settings error:', error);
    res.status(500).json({ error: 'Failed to load settings' });
  }
};

export const updateSettings = async (req, res) => {
  try {
    const current = await getGymSettings(req.gymOwnerId);
    const settings = normalizeSettings({ ...current, ...req.body });
    await prisma.gymOwner.update({ where: { id: req.gymOwnerId }, data: { settings } });
    res.json({ settings });
  } catch (error) {
    console.error('Update settings error:', error);
    res.status(500).json({ error: 'Failed to save settings' });
  }
};

/* ---------------- Charges (fees other than plans) and waivers ---------------- */

export const CHARGE_KINDS = ['admission', 'training', 'locker', 'product', 'penalty', 'opening_balance', 'waiver', 'other'];

export const addCharge = async (req, res) => {
  try {
    const { memberId, kind, description } = req.body;
    const amount = Math.round(Number(req.body.amount) * 100) / 100;

    if (!CHARGE_KINDS.includes(kind)) {
      return res.status(400).json({ error: 'Unknown charge type' });
    }
    if (!(amount > 0)) {
      return res.status(400).json({ error: 'Enter an amount more than zero' });
    }
    if (!(await findMember(req, memberId))) {
      return res.status(404).json({ error: 'Member not found' });
    }

    if (kind === 'waiver') {
      // Never forgive more than is actually owed — that would invent advance credit.
      const { balance } = await getBalance(memberId);
      if (amount > balance) {
        return res.status(400).json({ error: `They only owe ₹${Math.max(balance, 0)}` });
      }
    }

    const charge = await prisma.charge.create({
      data: {
        memberId,
        kind,
        amount: kind === 'waiver' ? -amount : amount,
        description: description?.trim() || null
      }
    });
    res.status(201).json({ charge, account: await getBalance(memberId) });
  } catch (error) {
    console.error('Add charge error:', error);
    res.status(500).json({ error: 'Failed to add the charge' });
  }
};

export const deleteCharge = async (req, res) => {
  try {
    const charge = await prisma.charge.findFirst({
      where: { id: req.params.id, member: { ...ownerScope(req) } }
    });
    if (!charge) {
      return res.status(404).json({ error: 'Charge not found' });
    }
    await prisma.charge.delete({ where: { id: charge.id } });
    res.json({ message: 'Charge deleted' });
  } catch (error) {
    console.error('Delete charge error:', error);
    res.status(500).json({ error: 'Failed to delete the charge' });
  }
};

/* ---------------- Refunds ---------------- */

// Money handed back to a member. Two cases:
//  - returning advance credit: just the refund (balance goes from −X back to 0)
//  - member is leaving: also cut the charge by the refunded amount and end
//    their plan today, so they don't end up "owing" what was handed back.
export const refund = async (req, res) => {
  try {
    const { memberId, method, leaving, remarks } = req.body;
    const amount = Math.round(Number(req.body.amount) * 100) / 100;

    if (!(amount > 0)) {
      return res.status(400).json({ error: 'Enter an amount more than zero' });
    }
    if (!PAYMENT_METHODS.includes(method)) {
      return res.status(400).json({ error: 'Choose how the money was given back' });
    }
    const member = await findMember(req, memberId);
    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }

    const ops = [
      prisma.payment.create({
        data: { memberId, amount, paymentMethod: method, kind: 'refund', remarks: remarks?.trim() || 'Refund' }
      })
    ];

    if (leaving) {
      ops.push(
        prisma.charge.create({
          data: { memberId, kind: 'waiver', amount: -amount, description: 'Unused part of plan refunded' }
        })
      );
      const plan = await prisma.membership.findFirst({
        where: { memberId, status: { not: 'cancelled' } },
        orderBy: { createdAt: 'desc' }
      });
      const today = new Date();
      if (plan && new Date(plan.endDate) > today) {
        ops.push(prisma.membership.update({ where: { id: plan.id }, data: { endDate: today, status: 'expired' } }));
      }
      ops.push(prisma.member.update({ where: { id: memberId }, data: { isActive: false } }));
    }

    await prisma.$transaction(ops);
    res.status(201).json({ message: 'Refund saved', account: await getBalance(memberId) });
  } catch (error) {
    console.error('Refund error:', error);
    res.status(500).json({ error: 'Failed to save the refund' });
  }
};
