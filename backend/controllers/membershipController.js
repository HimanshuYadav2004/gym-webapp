import prisma from '../config/db.js';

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

const PAYMENT_METHODS = ['cash', 'upi', 'card', 'online'];

// Renew + collect in one step. Unlike renewMembership (which always starts
// today), the new plan starts the day after the current one ends if that's
// still in the future, so renewing early never costs the member days. The
// payment, if any, is saved in the same transaction.
export const renewAndCollect = async (req, res) => {
  try {
    const { memberId, planName, planDuration, planAmount, startDate, amountPaid, paymentMethod } = req.body;

    const duration = parseInt(planDuration, 10);
    const price = parseFloat(planAmount);
    const paid = parseFloat(amountPaid) || 0;

    if (!planName || !String(planName).trim() || !(duration > 0) || !(price >= 0)) {
      return res.status(400).json({ error: 'Plan name, length and price are required' });
    }
    if (paid < 0) {
      return res.status(400).json({ error: 'Amount paid cannot be negative' });
    }
    if (paid > 0 && !PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({ error: 'Choose how they paid' });
    }

    const member = await prisma.member.findFirst({
      where: { id: memberId, ...ownerScope(req) },
      include: { memberships: { orderBy: { createdAt: 'desc' }, take: 1 } }
    });

    if (!member) {
      return res.status(404).json({ error: 'Member not found' });
    }

    const current = member.memberships[0];
    let start;
    if (startDate) {
      start = new Date(startDate);
    } else {
      start = new Date();
      start.setHours(0, 0, 0, 0);
      if (current && new Date(current.endDate) > start) {
        start = new Date(current.endDate);
      }
    }
    const end = new Date(start);
    end.setDate(end.getDate() + duration);

    const ops = [];
    if (current && current.status === 'active') {
      // Superseded — keeps it out of the "fees due" queries, same as renewMembership.
      ops.push(prisma.membership.update({ where: { id: current.id }, data: { status: 'expired' } }));
    }
    const createIndex = ops.length;
    ops.push(
      prisma.membership.create({
        data: {
          planName: String(planName).trim(),
          planDuration: duration,
          planAmount: price,
          startDate: start,
          endDate: end,
          memberId
        }
      })
    );
    if (paid > 0) {
      ops.push(
        prisma.payment.create({
          data: {
            amount: paid,
            paymentMethod,
            remarks: `Renewal — ${String(planName).trim()}`,
            memberId
          }
        })
      );
    }

    // Reactivating someone who renews is what the owner means 99% of the time.
    if (!member.isActive) {
      ops.push(prisma.member.update({ where: { id: memberId }, data: { isActive: true } }));
    }

    const results = await prisma.$transaction(ops);
    const membership = results[createIndex];

    res.status(201).json({ message: 'Membership renewed', membership });
  } catch (error) {
    console.error('Renew and collect error:', error);
    res.status(500).json({ error: 'Failed to renew membership' });
  }
};
