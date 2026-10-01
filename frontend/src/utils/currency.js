export const formatINR = (amount) =>
  `₹${Math.round(parseFloat(amount) || 0).toLocaleString('en-IN')}`;

// 'upi' -> 'UPI', 'cash' -> 'Cash'
export const formatPaymentMethod = (method = '') =>
  method.toLowerCase() === 'upi' ? 'UPI' : method.charAt(0).toUpperCase() + method.slice(1).toLowerCase();
