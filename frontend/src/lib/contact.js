import { localDigitsFromStored } from '../utils/phone';

// tel: link for a stored "+91XXXXXXXXXX" number, or null when there is no real number.
export const callLink = (stored) => {
  const digits = localDigitsFromStored(stored);
  return digits ? `tel:+91${digits}` : null;
};

// WhatsApp chat link, optionally with a pre-typed message.
export const whatsappLink = (stored, message) => {
  const digits = localDigitsFromStored(stored);
  if (!digits) return null;
  const text = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/91${digits}${text}`;
};

// Friendly fee reminder the owner can send in one tap (and edit before sending).
//   duesOnly: plan is fine, they just owe money (part-payment, extra charges)
export const reminderMessage = ({ memberName, gymName, statusDetail, amount, duesOnly }) => {
  const first = (memberName || '').split(' ')[0];
  const inr = (n) => `₹${Math.round(Number(n)).toLocaleString('en-IN')}`;
  const lines = duesOnly
    ? [`Hi ${first}, this is ${gymName || 'your gym'}.`, `You have ${inr(amount)} pending with us.`, 'Please pay at the front desk. Thank you! 💪']
    : [
        `Hi ${first}, this is ${gymName || 'your gym'}.`,
        statusDetail ? `Your ${statusDetail.charAt(0).toLowerCase()}${statusDetail.slice(1)}.` : null,
        amount ? `Amount to pay: ${inr(amount)}.` : null,
        'Please renew at the front desk. Thank you! 💪'
      ];
  return lines.filter(Boolean).join(' ');
};

// Payment receipt the owner can send right after collecting money.
export const receiptMessage = ({ memberName, gymName, paid, methods, planName, planEnd, balance }) => {
  const first = (memberName || '').split(' ')[0];
  const inr = (n) => `₹${Math.round(Number(n)).toLocaleString('en-IN')}`;
  const lines = [
    `Hi ${first}, payment received at ${gymName || 'the gym'} ✅`,
    `Amount: ${inr(paid)}${methods ? ` (${methods})` : ''}`,
    planName && planEnd ? `Plan: ${planName}, valid till ${planEnd}` : null,
    balance > 0 ? `Balance due: ${inr(balance)}` : balance < 0 ? `Advance with us: ${inr(-balance)}` : 'Balance due: ₹0',
    'Thank you! 💪'
  ];
  return lines.filter(Boolean).join('\n');
};
