import { useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Minus, Plus } from 'lucide-react';
import { formatINR } from '../utils/currency';
import { setGymSettingsCache, useGymSettings } from '@/lib/useGymSettings';
import { Button } from '@/components/ui/button';
import { MoneyInput } from '../components/form';

// The gym's own rules for fees, renewals and pauses.
const Settings = () => {
  const current = useGymSettings();
  const [form, setForm] = useState(current);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(current);
  }, [current]);

  const changed = JSON.stringify(form) !== JSON.stringify(current);

  const save = async () => {
    setSaving(true);
    try {
      const res = await axios.put('/api/settings', form);
      setGymSettingsCache(res.data.settings);
      toast.success('Settings saved');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not save settings');
    } finally {
      setSaving(false);
    }
  };

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <div className="max-w-2xl mx-auto space-y-6 pb-24 md:pb-0">
      <div>
        <h1 className="text-[1.65rem] font-bold tracking-tight">Gym settings</h1>
        <p className="text-muted-foreground">Your rules for fees, renewals and pauses.</p>
      </div>

      <section className="surface divide-y divide-border/70">
        <Setting
          title="Admission fee"
          text={form.admissionFee > 0 ? `${formatINR(form.admissionFee)} is added when someone joins (you can untick it).` : 'No joining fee. Set an amount to add one.'}
        >
          <div className="w-36">
            <MoneyInput id="admissionFee" value={form.admissionFee} onChange={(e) => set('admissionFee')(Number(e.target.value) || 0)} />
          </div>
        </Setting>

        <Setting
          title="Grace days after a plan ends"
          text={`If someone renews within ${form.graceDays} day${form.graceDays === 1 ? '' : 's'} of their plan ending, the new plan starts from the day it ended (they probably kept coming). After that, it starts on the renewal day.`}
        >
          <Stepper value={form.graceDays} onChange={set('graceDays')} min={0} max={60} unit="days" />
        </Setting>

        <Setting
          title="Stop chasing after"
          text={`Members whose plan ended more than ${form.lapsedAfterDays} days ago leave “Fees due” and move to “Bring them back”.`}
        >
          <Stepper value={form.lapsedAfterDays} onChange={set('lapsedAfterDays')} min={1} max={365} step={5} unit="days" />
        </Setting>

        <Setting title="Most pause days per plan" text={form.freezeMaxDays > 0 ? `A plan can be paused for up to ${form.freezeMaxDays} days in total (travel, injury).` : 'Pausing plans is turned off.'}>
          <Stepper value={form.freezeMaxDays} onChange={set('freezeMaxDays')} min={0} max={365} step={5} unit="days" />
        </Setting>
      </section>

      <div className="fixed md:static inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-20 bg-background/95 backdrop-blur border-t md:border-0 px-4 py-3 md:p-0">
        <div className="max-w-2xl mx-auto">
          <Button size="lg" className="w-full" disabled={!changed || saving} onClick={save}>
            {saving ? 'Saving…' : changed ? 'Save changes' : 'Saved'}
          </Button>
        </div>
      </div>
    </div>
  );
};

const Setting = ({ title, text, children }) => (
  <div className="p-4 space-y-3">
    <div>
      <p className="font-semibold">{title}</p>
      <p className="text-sm text-muted-foreground">{text}</p>
    </div>
    {children}
  </div>
);

const Stepper = ({ value, onChange, min, max, step = 1, unit }) => (
  <div className="flex items-center gap-3">
    <Button variant="outline" size="icon" onClick={() => onChange(Math.max(min, value - step))} disabled={value <= min} aria-label="Less">
      <Minus />
    </Button>
    <span className="min-w-[5rem] text-center text-lg font-bold tabular-nums">
      {value} <span className="text-sm font-medium text-muted-foreground">{unit}</span>
    </span>
    <Button variant="outline" size="icon" onClick={() => onChange(Math.min(max, value + step))} disabled={value >= max} aria-label="More">
      <Plus />
    </Button>
  </div>
);

export default Settings;
