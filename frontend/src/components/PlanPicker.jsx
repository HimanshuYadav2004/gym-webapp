import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import axios from 'axios';
import { format } from 'date-fns';
import { formatINR } from '../utils/currency';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Field, MoneyInput } from './form';

// Fallback prices for a gym that hasn't sold any plans yet. Once it has,
// /api/memberships/usual-plans returns what it actually charges.
export const DEFAULT_PLANS = [
  { planName: 'Monthly', planDuration: 30, planAmount: 1800 },
  { planName: 'Quarterly', planDuration: 90, planAmount: 4800 },
  { planName: 'Half-Yearly', planDuration: 180, planAmount: 8500 },
  { planName: 'Yearly', planDuration: 365, planAmount: 15000 }
];

export const durationLabel = (days) => {
  const d = Number(days);
  if (d === 30) return '1 month';
  if (d === 365) return '1 year';
  if (d > 0 && d % 30 === 0) return `${d / 30} months`;
  return `${d} days`;
};

// The gym's own prices win; defaults it never used stay as extra choices.
export const usePlans = () => {
  const [plans, setPlans] = useState(DEFAULT_PLANS);

  useEffect(() => {
    axios
      .get('/api/memberships/usual-plans')
      .then((res) => {
        const used = res.data.plans || [];
        if (used.length === 0) return;
        const usedNames = new Set(used.map((p) => p.planName.toLowerCase()));
        setPlans(
          [
            ...used.map(({ planName, planDuration, planAmount }) => ({ planName, planDuration, planAmount })),
            ...DEFAULT_PLANS.filter((p) => !usedNames.has(p.planName.toLowerCase()))
          ].sort((a, b) => a.planDuration - b.planDuration)
        );
      })
      .catch(() => {});
  }, []);

  return plans;
};

export const isPlanValid = (plan) =>
  !!plan &&
  plan !== 'none' &&
  String(plan.planName).trim() !== '' &&
  Number(plan.planDuration) > 0 &&
  plan.planAmount !== '' &&
  Number(plan.planAmount) >= 0;

// Plan cards + "Other", then price / start-date fields for the chosen one.
// `plan` is { planName, planDuration, planAmount, custom? } or null.
export const PlanPicker = ({ plans, plan, onChange, startDate, onStartDate, startHint }) => {
  const custom = plan?.custom;
  const end =
    plan && Number(plan.planDuration) > 0 && startDate
      ? new Date(new Date(startDate).getTime() + Number(plan.planDuration) * 86400000)
      : null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        {plans.map((p) => {
          const selected = plan && !custom && plan.planName === p.planName && Number(plan.planDuration) === p.planDuration;
          return (
            <button
              key={`${p.planName}-${p.planDuration}`}
              type="button"
              onClick={() => onChange({ ...p })}
              className={cn(
                'relative text-left rounded-2xl border-2 p-4 bg-card transition-colors',
                selected ? 'border-primary bg-primary/5' : 'border-border active:bg-accent'
              )}
            >
              {selected && (
                <span className="absolute top-3 right-3 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                  <Check size={14} strokeWidth={3} />
                </span>
              )}
              <p className="font-semibold pr-6 break-words">{p.planName}</p>
              <p className="text-sm text-muted-foreground">{durationLabel(p.planDuration)}</p>
              <p className="text-xl font-bold mt-2">{formatINR(p.planAmount)}</p>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onChange({ planName: '', planDuration: 30, planAmount: '', custom: true })}
          className={cn(
            'text-left rounded-2xl border-2 border-dashed p-4 bg-card transition-colors',
            custom ? 'border-primary bg-primary/5' : 'border-border active:bg-accent'
          )}
        >
          <p className="font-semibold">Other</p>
          <p className="text-sm text-muted-foreground">Your own plan</p>
        </button>
      </div>

      {plan && (
        <div className="space-y-5 rounded-2xl bg-card border p-4">
          {custom && (
            <>
              <Field label="Plan name" htmlFor="planName" hint="Use words, e.g. “2 Months” — not the price">
                <Input
                  id="planName"
                  value={plan.planName}
                  onChange={(e) => onChange({ ...plan, planName: e.target.value })}
                  placeholder="e.g. 2 Months, Couple plan"
                  autoFocus
                />
              </Field>
              <Field label="How many days?" htmlFor="planDays">
                <Input
                  id="planDays"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={plan.planDuration}
                  onChange={(e) => onChange({ ...plan, planDuration: e.target.value })}
                />
              </Field>
            </>
          )}
          <Field label="Price for this member" htmlFor="planPrice" hint={!custom ? 'Change it if you gave a discount' : null}>
            <MoneyInput
              id="planPrice"
              value={plan.planAmount}
              onChange={(e) => onChange({ ...plan, planAmount: e.target.value })}
            />
          </Field>
          <Field
            label="Starts on"
            htmlFor="startDate"
            hint={end && !isNaN(end) ? `${startHint ? `${startHint} · ` : ''}Runs till ${format(end, 'd MMM yyyy')}` : startHint}
          >
            <Input id="startDate" type="date" value={startDate} onChange={(e) => onStartDate(e.target.value)} />
          </Field>
        </div>
      )}
    </div>
  );
};
