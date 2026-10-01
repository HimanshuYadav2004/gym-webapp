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
export const reminderMessage = ({ memberName, gymName, statusDetail, amount }) => {
  const first = (memberName || '').split(' ')[0];
  const lines = [
    `Hi ${first}, this is ${gymName || 'your gym'}.`,
    statusDetail ? `Your ${statusDetail.charAt(0).toLowerCase()}${statusDetail.slice(1)}.` : null,
    amount ? `Renewal fee: ₹${Math.round(Number(amount)).toLocaleString('en-IN')}.` : null,
    'Please renew at the front desk. Thank you! 💪'
  ];
  return lines.filter(Boolean).join(' ');
};
