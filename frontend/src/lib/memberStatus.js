import { format } from 'date-fns';
import { formatINR } from '../utils/currency';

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

// The plan that counts: newest one that wasn't cancelled.
export const currentPlan = (member) => member?.memberships?.find((m) => m.status !== 'cancelled') ?? null;

export const isPaused = (plan) => {
  if (!plan?.pausedFrom || !plan?.pausedUntil) return false;
  const now = new Date();
  return now >= new Date(plan.pausedFrom) && now < new Date(plan.pausedUntil);
};

// One plain-language plan status per member, so every screen says the same thing.
//   key:    active | due | expired | paused | noplan | inactive  (used for filters)
//   label:  short badge text
//   detail: the sentence an owner actually reads
//   tone:   Badge variant
export const getMemberStatus = (member, plan = currentPlan(member)) => {
  if (member && member.isActive === false) {
    return { key: 'inactive', label: 'Inactive', detail: 'Marked inactive', tone: 'neutral' };
  }
  if (!plan?.endDate) {
    return { key: 'noplan', label: 'No plan', detail: 'No plan added yet', tone: 'neutral' };
  }
  if (isPaused(plan)) {
    return {
      key: 'paused',
      label: 'Paused',
      detail: `Paused till ${format(new Date(plan.pausedUntil), 'd MMM')}`,
      tone: 'neutral'
    };
  }

  const days = daysUntil(plan.endDate);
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
  return { key: 'active', label: 'Active', detail: `Active till ${format(new Date(plan.endDate), 'd MMM yyyy')}`, tone: 'success', days };
};

// The money side, from the server-computed balance (+ owes, − advance).
export const getMoneyStatus = (balance) => {
  const b = Number(balance) || 0;
  if (b > 0) return { key: 'owes', label: `Owes ${formatINR(b)}`, tone: 'danger', amount: b };
  if (b < 0) return { key: 'advance', label: `${formatINR(-b)} advance`, tone: 'success', amount: -b };
  return { key: 'clear', label: 'All paid', tone: 'neutral', amount: 0 };
};
