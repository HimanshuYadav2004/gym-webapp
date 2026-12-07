import { Plus, X } from 'lucide-react';
import { formatINR } from '../utils/currency';
import { cn } from '@/lib/utils';
import { Chips, MoneyInput, OptionCard, PAY_METHODS } from './form';

// "What did they pay?" for any flow that takes money (add member, renew, collect).
//
// value: { choice: 'full' | 'other' | 'none', rows: [{ amount, method }] }
//   full  — exactly `total`, optionally split across methods
//   other — any amount: less than total stays due, more becomes advance
//   none  — nothing today; the whole total stays due

export const initialPayment = (choice = 'full') => ({ choice, rows: [{ amount: '', method: 'cash' }] });

const sum = (rows) => rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);

// The payments to send to the API: [{ amount, method }] with amounts > 0.
export const paymentsFrom = (value, total) => {
  if (value.choice === 'none') return [];
  if (value.choice === 'full' && value.rows.length === 1) return total > 0 ? [{ amount: total, method: value.rows[0].method }] : [];
  return value.rows.filter((r) => Number(r.amount) > 0).map((r) => ({ amount: Number(r.amount), method: r.method }));
};

export const paidTotal = (value, total) => paymentsFrom(value, total).reduce((s, p) => s + p.amount, 0);

// Valid when a split "full" adds up to the total and "other" has some money in it.
export const isPaymentValid = (value, total) => {
  if (value.choice === 'none') return true;
  if (value.rows.some((r) => r.amount !== '' && !(Number(r.amount) > 0))) return false;
  if (value.choice === 'full') return value.rows.length === 1 || Math.abs(sum(value.rows) - total) < 0.01;
  return sum(value.rows) > 0;
};

const PaymentInput = ({ total, value: raw, onChange, fullLabel, allowNone = true }) => {
  // Nothing to pay in full (e.g. no plan, no fee): show 'not paid yet' instead.
  const value = raw.choice === 'full' && !(total > 0) ? { ...raw, choice: allowNone ? 'none' : 'other' } : raw;
  const set = (patch) => onChange({ ...value, ...patch });
  const setRow = (i, patch) => set({ rows: value.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) });

  const choose = (choice) =>
    set({ choice, rows: [{ amount: choice === 'other' ? '' : '', method: value.rows[0]?.method || 'cash' }] });

  const split = () => {
    const first = value.choice === 'full' ? String(total) : value.rows[0].amount;
    set({ rows: [{ ...value.rows[0], amount: first }, { amount: '', method: value.rows[0].method === 'upi' ? 'cash' : 'upi' }] });
  };

  const paid = paidTotal(value, total);
  const diff = Math.round((total - paid) * 100) / 100;
  const splitRows = value.choice === 'other' || value.rows.length > 1;

  return (
    <div className="space-y-3">
      {total > 0 && (
        <OptionCard selected={value.choice === 'full'} onClick={() => choose('full')} title={fullLabel || `Paid ${formatINR(total)}`} desc="The full amount" />
      )}
      <OptionCard
        selected={value.choice === 'other'}
        onClick={() => choose('other')}
        title={total > 0 ? 'Paid a different amount' : 'Paid something'}
        desc={total > 0 ? 'Less stays due · more is kept as advance' : 'Kept as advance for later'}
      />
      {allowNone && <OptionCard selected={value.choice === 'none'} onClick={() => choose('none')} title="Not paid yet" desc="It will show as due" />}

      {value.choice !== 'none' && (
        <div className="rounded-2xl bg-muted/50 p-4 space-y-4">
          {value.rows.map((row, i) => (
            <div key={i} className="space-y-3">
              {splitRows && (
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <MoneyInput
                      id={`pay-${i}`}
                      min="1"
                      value={row.amount}
                      onChange={(e) => setRow(i, { amount: e.target.value })}
                      autoFocus={i === value.rows.length - 1 && value.choice === 'other'}
                    />
                  </div>
                  {value.rows.length > 1 && (
                    <button
                      type="button"
                      onClick={() => set({ rows: value.rows.filter((_, j) => j !== i) })}
                      aria-label="Remove this part"
                      className="w-11 h-11 flex items-center justify-center rounded-xl text-muted-foreground active:bg-accent"
                    >
                      <X size={20} />
                    </button>
                  )}
                </div>
              )}
              <Chips options={PAY_METHODS} value={row.method} onChange={(m) => setRow(i, { method: m })} />
            </div>
          ))}

          {value.rows.length < 3 && (
            <button type="button" onClick={split} className="flex items-center gap-1.5 text-sm font-semibold text-primary">
              <Plus size={16} /> {value.rows.length === 1 ? 'Split between cash and UPI' : 'Add another part'}
            </button>
          )}

          {total > 0 && (value.choice === 'other' || value.rows.length > 1) && paid > 0 && (
            <p className={cn('text-sm font-medium', diff > 0 ? 'text-destructive' : diff < 0 ? 'text-success' : 'text-muted-foreground')}>
              {value.choice === 'full' && Math.abs(diff) >= 0.01
                ? `The parts add up to ${formatINR(paid)}, but the total is ${formatINR(total)}`
                : diff > 0
                  ? `${formatINR(diff)} will stay due`
                  : diff < 0
                    ? `${formatINR(-diff)} will be kept as advance`
                    : 'Fully paid'}
            </p>
          )}
        </div>
      )}

      {value.choice === 'none' && total > 0 && <p className="text-sm font-medium text-destructive">{formatINR(total)} will show as due</p>}
    </div>
  );
};

export default PaymentInput;
