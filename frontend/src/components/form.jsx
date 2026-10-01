import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Small, phone-sized form building blocks shared by the redesigned owner screens.

export const Field = ({ label, htmlFor, hint, error, children }) => (
  <div className="space-y-2">
    {label && (
      <Label htmlFor={htmlFor} className="text-base font-semibold">
        {label}
      </Label>
    )}
    {children}
    {error ? (
      <p className="text-sm text-destructive">{error}</p>
    ) : (
      hint && <p className="text-sm text-muted-foreground">{hint}</p>
    )}
  </div>
);

export const Chips = ({ options, value, onChange }) => (
  <div className="flex flex-wrap gap-2">
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        onClick={() => onChange(o.value)}
        className={cn(
          'h-11 px-5 rounded-full border-2 font-semibold transition-colors',
          value === o.value ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-card active:bg-accent'
        )}
      >
        {o.label}
      </button>
    ))}
  </div>
);

export const OptionCard = ({ selected, onClick, title, desc }) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      'w-full flex items-center gap-4 rounded-2xl border-2 p-4 bg-card text-left transition-colors',
      selected ? 'border-primary bg-primary/5' : 'border-border active:bg-accent'
    )}
  >
    <span
      className={cn(
        'w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0',
        selected ? 'border-primary bg-primary text-primary-foreground' : 'border-input'
      )}
    >
      {selected && <Check size={14} strokeWidth={3} />}
    </span>
    <span>
      <span className="block font-semibold text-[1.05rem]">{title}</span>
      {desc && <span className="block text-sm text-muted-foreground">{desc}</span>}
    </span>
  </button>
);

export const MoneyInput = ({ id, value, onChange, autoFocus, min = '0' }) => (
  <div className="relative">
    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground font-medium">₹</span>
    <Input
      id={id}
      type="number"
      inputMode="numeric"
      min={min}
      value={value}
      onChange={onChange}
      className="pl-8"
      autoFocus={autoFocus}
    />
  </div>
);

export const SummaryRow = ({ label, value, sub, danger }) => (
  <div className="flex items-start justify-between gap-4 px-4 py-3">
    <span className="text-muted-foreground shrink-0">{label}</span>
    <span className="text-right min-w-0">
      <span className={cn('block font-semibold break-words', danger && 'text-destructive')}>{value}</span>
      {sub && <span className="block text-sm text-muted-foreground">{sub}</span>}
    </span>
  </div>
);

export const PAY_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' }
];
