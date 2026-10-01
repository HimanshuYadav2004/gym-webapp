import { format } from 'date-fns';

const DAY = 24 * 60 * 60 * 1000;
export const DUE_SOON_DAYS = 7;

// Whole days from today until `date` (negative once it has passed).
export const daysUntil = (date) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const end = new Date(date);
  end.setHours(0, 0, 0, 0);
  return Math.round((end - today) / DAY);
};

// One plain-language status per member, so every screen says the same thing.
//   key:    active | due | expired | noplan | inactive  (used for filters)
//   label:  short badge text
//   detail: the sentence an owner actually reads
//   tone:   Badge variant
export const getMemberStatus = (member, endDate = member?.memberships?.[0]?.endDate) => {
  if (member && member.isActive === false) {
    return { key: 'inactive', label: 'Inactive', detail: 'Marked inactive', tone: 'neutral' };
  }

  if (!endDate) {
    return { key: 'noplan', label: 'No plan', detail: 'No plan added yet', tone: 'neutral' };
  }

  const days = daysUntil(endDate);

  if (days < 0) {
    const ago = -days;
    return {
      key: 'expired',
      label: 'Expired',
      detail: ago === 1 ? 'Plan ended yesterday' : `Plan ended ${ago} days ago`,
      tone: 'danger',
      days
    };
  }

  if (days <= DUE_SOON_DAYS) {
    return {
      key: 'due',
      label: 'Due soon',
      detail: days === 0 ? 'Plan ends today' : days === 1 ? 'Plan ends tomorrow' : `Plan ends in ${days} days`,
      tone: 'warning',
      days
    };
  }

  return {
    key: 'active',
    label: 'Active',
    detail: `Active till ${format(new Date(endDate), 'd MMM yyyy')}`,
    tone: 'success',
    days
  };
};

// Plans created before the redesign were often paid in separate, unordered
// steps, so their payments can't be matched to them reliably — only track
// "still to pay" for plans created from this date on.
const BALANCE_TRACKING_SINCE = new Date('2026-10-01T00:00:00+05:30');

// How much of the current plan is still unpaid (0 when fully paid or unknown).
export const getBalance = (member) => {
  const plan = member?.memberships?.[0];
  if (!plan || new Date(plan.createdAt) < BALANCE_TRACKING_SINCE) return 0;
  // A minute of slack: the joining/renewal payment is saved alongside the plan.
  const since = new Date(plan.createdAt).getTime() - 60 * 1000;
  const paid = (member.payments || [])
    .filter((p) => new Date(p.createdAt).getTime() >= since)
    .reduce((sum, p) => sum + Number(p.amount), 0);
  return Math.max(Number(plan.planAmount) - paid, 0);
};
