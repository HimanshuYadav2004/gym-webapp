import prisma from '../config/db.js';
import { uploadToSupabase, deleteFromSupabase } from '../middleware/uploadSupabase.js';
import { getBalance, parsePayments } from '../services/ledger.js';

const clean = (v) => (typeof v === 'string' ? v.trim() : v) || null;

// One-step "new member joined": creates the member, their first plan and the
// money they paid in a single transaction, so a half-saved member can't exist.
// If the DB write fails after the photo uploaded, the photo is removed again.
export const onboardMember = async (req, res) => {
  const {
    fullName,
    phoneNumber,
    address,
    email,
    gender,
    dateOfBirth,
    emergencyContact,
    planName,
    planDuration,
    planAmount,
    startDate,
    admissionFee,
    gymOwnerId
  } = req.body;

  // Same rule as createMember: only a super admin may target another gym.
  const targetGymOwnerId = req.isSuperAdmin && gymOwnerId ? gymOwnerId : req.gymOwnerId;

  if (!clean(fullName) || !clean(phoneNumber)) {
    return res.status(400).json({ error: 'Name and phone number are required' });
  }

  const hasPlan = !!clean(planName);
  const duration = parseInt(planDuration, 10);
  const price = parseFloat(planAmount);
  if (hasPlan && (!(duration > 0) || !(price >= 0))) {
    return res.status(400).json({ error: 'Plan length and price are required' });
  }

  const fee = Math.round(Number(admissionFee) * 100) / 100 || 0;
  if (fee < 0) {
    return res.status(400).json({ error: 'Admission fee cannot be negative' });
  }

  // One or more payments (e.g. part cash, part UPI). Anything paid beyond
  // plan + fee simply becomes advance credit on the member's balance.
  let payments;
  try {
    payments = parsePayments(req.body);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }

  let photoUrl = null;
  try {
    if (req.isSuperAdmin) {
      const targetGym = await prisma.gymOwner.findFirst({ where: { id: targetGymOwnerId, isSuperAdmin: false } });
      if (!targetGym) {
        return res.status(404).json({ error: 'Target gym not found' });
      }
    }

    // Same phone already on the books is almost always a returning member,
    // not a new one — send the owner to them instead of creating a duplicate.
    const existing = await prisma.member.findFirst({
      where: { gymOwnerId: targetGymOwnerId, phoneNumber: clean(phoneNumber) },
      select: { id: true, fullName: true }
    });
    if (existing) {
      return res.status(409).json({
        error: `${existing.fullName} already has this phone number`,
        existingMember: existing
      });
    }

    const memberCount = await prisma.member.count({ where: { gymOwnerId: targetGymOwnerId } });
    const membershipId = `MEM${Date.now()}${memberCount + 1}`;

    if (req.file) {
      photoUrl = await uploadToSupabase(req.file, 'members');
    }

    const start = startDate ? new Date(startDate) : new Date();
    const end = new Date(start);
    end.setDate(end.getDate() + duration);

    const member = await prisma.member.create({
      data: {
        membershipId,
        fullName: clean(fullName),
        phoneNumber: clean(phoneNumber),
        address: clean(address),
        email: clean(email),
        gender: clean(gender),
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
        emergencyContact: clean(emergencyContact),
        photoUrl,
        gymOwnerId: targetGymOwnerId,
        ...(hasPlan && {
          memberships: {
            create: {
              planName: clean(planName),
              planDuration: duration,
              planAmount: price,
              startDate: start,
              endDate: end
            }
          }
        }),
        ...(fee > 0 && {
          charges: { create: { kind: 'admission', amount: fee, description: 'Admission fee' } }
        }),
        ...(payments.length > 0 && {
          payments: {
            create: payments.map((p) => ({ ...p, remarks: hasPlan ? `Joining — ${clean(planName)}` : 'Joining' }))
          }
        })
      },
      include: { memberships: true, payments: true }
    });

    res.status(201).json({ message: 'Member added', member, account: await getBalance(member.id) });
  } catch (error) {
    console.error('Onboard member error:', error);
    if (photoUrl) {
      await deleteFromSupabase(photoUrl).catch(() => {});
    }
    res.status(500).json({ error: 'Failed to add member' });
  }
};
