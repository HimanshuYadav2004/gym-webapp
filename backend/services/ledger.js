import { Prisma } from '@prisma/client';
import prisma from '../config/db.js';

// ---------------------------------------------------------------------------
// The member's account ("khata"):
//
//   balance = plan fees + other charges − (payments − refunds)
//
//   > 0  the member owes this much
//   < 0  the member has paid in advance (credit, used up by the next charge)
//
// Only records created on/after Member.ledgerStartAt count — earlier records
// pre-date balance tracking and can't be matched reliably. Cancelled plans
// are never charged. Waivers are negative charges.
// ---------------------------------------------------------------------------

const DAY = 24 * 60 * 60 * 1000;

const toNumber = (v) => (v == null ? 0 : Number(v));

// Balances for every member of a gym (or just the given member ids), in one query.
export const getBalances = async ({ gymOwnerId, memberIds } = {}) => {
  const filters = [];
  if (gymOwnerId) filters.push(Prisma.sql`m."gymOwnerId" = ${gymOwnerId}`);
  if (memberIds?.length) filters.push(Prisma.sql`m.id IN (${Prisma.join(memberIds)})`);
  const where = filters.length ? Prisma.sql`WHERE ${Prisma.join(filters, ' AND ')}` : Prisma.empty;

  const rows = await prisma.$queryRaw`
    SELECT
      m.id AS "memberId",
      COALESCE((
        SELECT SUM(ms."planAmount") FROM memberships ms
        WHERE ms."memberId" = m.id AND ms.status <> 'cancelled'
          AND ms."createdAt" >= COALESCE(m."ledgerStartAt", to_timestamp(0))
      ), 0) AS "plans",
      COALESCE((
        SELECT SUM(c.amount) FROM charges c
        WHERE c."memberId" = m.id
          AND c."createdAt" >= COALESCE(m."ledgerStartAt", to_timestamp(0))
      ), 0) AS "charges",
      COALESCE((
        SELECT SUM(CASE WHEN p.kind = 'refund' THEN -p.amount ELSE p.amount END) FROM payments p
        WHERE p."memberId" = m.id
          AND p."createdAt" >= COALESCE(m."ledgerStartAt", to_timestamp(0))
      ), 0) AS "paid"
    FROM members m
    ${where}
  `;

  const map = new Map();
  for (const r of rows) {
    const plans = toNumber(r.plans);
    const charges = toNumber(r.charges);
    const paid = toNumber(r.paid);
    map.set(r.memberId, { plans, charges, paid, balance: Math.round((plans + charges - paid) * 100) / 100 });
  }
  return map;
};

export const getBalance = async (memberId) =>
  (await getBalances({ memberIds: [memberId] })).get(memberId) || { plans: 0, charges: 0, paid: 0, balance: 0 };

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

// Whole days from today to `date` (negative once passed).
export const daysUntil = (date) => {
  const end = new Date(date);
  end.setHours(0, 0, 0, 0);
  return Math.round((end - startOfToday()) / DAY);
};

// Where a member's latest plan stands, in the gym's own terms.
//   none · active · ending (≤ dueWindow days left) · paused · grace (ended ≤ graceDays ago)
//   expired (ended, within lapsedAfterDays) · lapsed (ended longer ago)
export const planState = (plan, settings, dueWindow = 7) => {
  if (!plan) return { state: 'none', daysLeft: null };
  const daysLeft = daysUntil(plan.endDate);
  const now = new Date();
  if (plan.pausedFrom && plan.pausedUntil && now >= new Date(plan.pausedFrom) && now < new Date(plan.pausedUntil)) {
    return { state: 'paused', daysLeft };
  }
  if (daysLeft > dueWindow) return { state: 'active', daysLeft };
  if (daysLeft >= 0) return { state: 'ending', daysLeft };
  if (-daysLeft <= settings.graceDays) return { state: 'grace', daysLeft };
  if (-daysLeft <= settings.lapsedAfterDays) return { state: 'expired', daysLeft };
  return { state: 'lapsed', daysLeft };
};

// When a renewal should start if the owner doesn't pick a date:
//  - plan still running      -> the day it ends (no days lost by renewing early)
//  - ended within grace days -> the day it ended (they most likely kept coming)
//  - ended longer ago        -> today (they were away)
export const smartStartDate = (current, settings) => {
  const today = startOfToday();
  if (!current) return today;
  const end = new Date(current.endDate);
  if (end >= today) return end;
  const daysAgo = Math.round((today - new Date(end).setHours(0, 0, 0, 0)) / DAY);
  return daysAgo <= settings.graceDays ? end : today;
};

// Turn a request's payments into rows: accepts `payments` (array or JSON
// string of {amount, method}) or the older single amountPaid + paymentMethod.
export const PAYMENT_METHODS = ['cash', 'upi', 'card', 'online'];

export const parsePayments = (body) => {
  let list = body.payments;
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list);
    } catch {
      list = null;
    }
  }
  if (!Array.isArray(list)) {
    list = body.amountPaid ? [{ amount: body.amountPaid, method: body.paymentMethod }] : [];
  }
  const rows = [];
  for (const p of list) {
    const amount = Math.round(Number(p?.amount) * 100) / 100;
    if (!amount) continue;
    if (!(amount > 0)) throw new Error('Payment amounts must be more than zero');
    if (!PAYMENT_METHODS.includes(p.method)) throw new Error('Choose how they paid');
    rows.push({ amount, paymentMethod: p.method });
  }
  return rows;
};
