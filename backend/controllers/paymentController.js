import prisma from '../config/db.js';
import { getBalance, parsePayments } from '../services/ledger.js';

const ownerScope = (req) => (req.isSuperAdmin ? {} : { gymOwnerId: req.gymOwnerId });

export const createPayment = async (req, res) => {
  try {
    const { memberId, amount, paymentMethod, remarks, paymentDate } = req.body;

    // One payment, or several at once (`payments: [{amount, method}]`, e.g. part cash, part UPI).
    let rows;
    try {
      rows = parsePayments(req.body.payments ? req.body : { amountPaid: amount, paymentMethod });
    } catch (e) {
      return res.status(400).json({ error: e.message });
    }
    if (rows.length === 0) {
      return res.status(400).json({ error: 'Enter an amount more than zero' });
    }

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

    const when = paymentDate ? new Date(paymentDate) : new Date();
    const payments = await prisma.$transaction(
      rows.map((r) => prisma.payment.create({ data: { ...r, remarks, paymentDate: when, memberId } }))
    );

    res.status(201).json({
      message: 'Payment recorded successfully',
      payment: payments[0],
      payments,
      account: await getBalance(memberId)
    });
  } catch (error) {
    console.error('Create payment error:', error);
    res.status(500).json({ error: 'Failed to record payment' });
  }
};

export const updatePayment = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, paymentMethod, remarks, paymentDate } = req.body;

    const payment = await prisma.payment.findFirst({
      where: {
        id,
        member: { ...ownerScope(req) }
      }
    });

    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    const updatedPayment = await prisma.payment.update({
      where: { id },
      data: {
        amount: amount !== undefined ? parseFloat(amount) : payment.amount,
        paymentMethod: paymentMethod ?? payment.paymentMethod,
        remarks: remarks !== undefined ? remarks : payment.remarks,
        paymentDate: paymentDate ? new Date(paymentDate) : payment.paymentDate
      }
    });

    res.json({
      message: 'Payment updated successfully',
      payment: updatedPayment
    });
  } catch (error) {
    console.error('Update payment error:', error);
    res.status(500).json({ error: 'Failed to update payment' });
  }
};

export const deletePayment = async (req, res) => {
  try {
    const { id } = req.params;

    const payment = await prisma.payment.findFirst({
      where: {
        id,
        member: { ...ownerScope(req) }
      }
    });

    if (!payment) {
      return res.status(404).json({ error: 'Payment not found' });
    }

    await prisma.payment.delete({ where: { id } });

    res.json({ message: 'Payment deleted successfully' });
  } catch (error) {
    console.error('Delete payment error:', error);
    res.status(500).json({ error: 'Failed to delete payment' });
  }
};

export const getAllPayments = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const where = {
      member: {
        gymOwnerId: req.gymOwnerId
      },
      ...(startDate && endDate && {
        paymentDate: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      })
    };

    const payments = await prisma.payment.findMany({
      where,
      include: {
        member: {
          select: {
            id: true,
            fullName: true,
            membershipId: true,
            photoUrl: true
          }
        }
      },
      orderBy: { paymentDate: 'desc' }
    });

    // Money in minus money given back
    const total = payments.reduce((sum, p) => sum + (p.kind === 'refund' ? -1 : 1) * parseFloat(p.amount), 0);

    res.json({ payments, total });
  } catch (error) {
    console.error('Get all payments error:', error);
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
};
