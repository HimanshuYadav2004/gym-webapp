import { useEffect, useState } from 'react';
import { Camera, Trash2, Check, MessageCircle, CircleCheckBig } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { formatINR } from '../utils/currency';
import { digitsOnly, localDigitsFromStored, toStoredPhone } from '../utils/phone';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ActionSheet from './ActionSheet';
import PaymentInput, { initialPayment, paymentsFrom, paidTotal, isPaymentValid } from './PaymentInput';
import { Field, Chips, OptionCard, MoneyInput, SummaryRow, PAY_METHODS } from './form';
import { currentPlan, daysUntil } from '@/lib/memberStatus';
import { useGymSettings } from '@/lib/useGymSettings';
import { whatsappLink, receiptMessage } from '@/lib/contact';
import { cn } from '@/lib/utils';
import { PlanPicker, usePlans, isPlanValid } from './PlanPicker';

// Bottom sheets behind every button on the owner's member page.
// Each one: `open`, `onOpenChange`, the record it acts on, and `onDone` to refetch.

const toISODate = (d) => format(new Date(d), 'yyyy-MM-dd');
const todayISO = () => format(new Date(), 'yyyy-MM-dd');

const ALL_PAY_METHODS = [...PAY_METHODS, { value: 'online', label: 'Bank' }];

const errorText = (error, fallback) => error.response?.data?.error || fallback;

const DeleteButton = ({ onClick, label }) => (
  <Button variant="ghost" className="w-full text-destructive hover:text-destructive hover:bg-destructive/10" onClick={onClick}>
    <Trash2 /> {label}
  </Button>
);

/* ------------------------------------------------------------------ */
/* Renew — plan + old dues/advance (+ re-joining fee) in one save.     */
/* ------------------------------------------------------------------ */

// Same rule as the backend's smartStartDate, so the owner sees the date that will be used.
const smartStart = (current, settings) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (!current) return { date: today, hint: null };
  const end = new Date(current.endDate);
  if (end >= today) return { date: end, hint: 'Starts when the current plan ends' };
  const ago = -daysUntil(end);
  if (ago <= settings.graceDays) return { date: end, hint: `Back-dated to when the plan ended (renewed within ${settings.graceDays} days)` };
  return { date: today, hint: 'Starts today because they were away' };
};

const methodsText = (payments) =>
  [...new Set(payments.map((p) => PAY_METHODS.find((m) => m.value === p.method)?.label || p.method))].join(' + ');

export const RenewSheet = ({ open, onOpenChange, member, balance, onDone }) => {
  const plans = usePlans();
  const settings = useGymSettings();
  const current = currentPlan(member);
  const lapsed = !!current && daysUntil(current.endDate) < -settings.lapsedAfterDays;
  const [plan, setPlan] = useState(null);
  const [startDate, setStartDate] = useState(todayISO());
  const [startHint, setStartHint] = useState(null);
  const [withFee, setWithFee] = useState(false);
  const [payment, setPayment] = useState(initialPayment());
  const [saving, setSaving] = useState(false);

  // Fresh form each time it opens: same plan as last time, smart start date.
  useEffect(() => {
    if (!open) return;
    const start = smartStart(current, settings);
    setStartDate(toISODate(start.date));
    setStartHint(start.hint);
    if (current) {
      const match = plans.find((p) => p.planName.toLowerCase() === current.planName.toLowerCase());
      setPlan(
        match
          ? { ...match }
          : { planName: current.planName, planDuration: current.planDuration, planAmount: Number(current.planAmount), custom: true }
      );
    } else {
      setPlan(null);
    }
    setWithFee(lapsed && settings.admissionFee > 0);
    setPayment(initialPayment());
    // Re-run once the gym's own prices/settings arrive.
  }, [open, plans, settings]); // eslint-disable-line react-hooks/exhaustive-deps

  const price = plan ? Number(plan.planAmount) || 0 : 0;
  const fee = withFee ? settings.admissionFee : 0;
  const total = Math.max(price + fee + balance, 0);
  const paid = paidTotal(payment, total);
  const valid = isPlanValid(plan) && isPaymentValid(payment, total);

  const save = async () => {
    setSaving(true);
    try {
      const payments = paymentsFrom(payment, total);
      const res = await axios.post('/api/memberships/renew-and-collect', {
        memberId: member.id,
        planName: plan.planName.trim(),
        planDuration: plan.planDuration,
        planAmount: price,
        startDate,
        rejoinFee: fee,
        payments
      });
      toast.success(`${member.fullName.split(' ')[0]}’s plan renewed`);
      onOpenChange(false);
      onDone(payments.length ? { paid, methods: methodsText(payments), plan: res.data.membership, account: res.data.account } : null);
    } catch (error) {
      toast.error(errorText(error, 'Could not renew. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      title={`Renew ${member.fullName.split(' ')[0]}`}
      description="Choose the plan and what they paid"
      footer={
        <Button size="lg" className="w-full" disabled={!valid || saving} onClick={save}>
          {saving ? 'Saving…' : paid > 0 ? `Renew & save ${formatINR(paid)}` : 'Renew plan'}
        </Button>
      }
    >
      <div className="space-y-6">
        <PlanPicker
          plans={plans}
          plan={plan}
          onChange={(p) => {
            setPlan(p);
            setPayment(initialPayment());
          }}
          startDate={startDate}
          onStartDate={(v) => {
            setStartDate(v || todayISO());
            setStartHint(null);
          }}
          startHint={startHint}
        />

        {plan && (
          <>
            {/* What they owe today, line by line */}
            <div className="rounded-2xl border divide-y divide-border/70">
              <SummaryRow label={plan.planName || 'New plan'} value={formatINR(price)} />
              {settings.admissionFee > 0 && (
                <button
                  type="button"
                  onClick={() => setWithFee((v) => !v)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
                >
                  <span className="flex items-center gap-3">
                    <span
                      className={cn(
                        'w-5 h-5 rounded-md border-2 flex items-center justify-center',
                        withFee ? 'bg-primary border-primary text-primary-foreground' : 'border-input'
                      )}
                    >
                      {withFee && <Check size={13} strokeWidth={3} />}
                    </span>
                    <span className="text-muted-foreground">Re-joining fee{lapsed ? '' : ' (optional)'}</span>
                  </span>
                  <span className={cn('font-semibold', !withFee && 'text-muted-foreground line-through')}>
                    {formatINR(settings.admissionFee)}
                  </span>
                </button>
              )}
              {balance > 0 && <SummaryRow label="Old dues" value={`+ ${formatINR(balance)}`} danger />}
              {balance < 0 && <SummaryRow label="Advance already paid" value={`− ${formatINR(-balance)}`} />}
              <SummaryRow label="To pay now" value={formatINR(total)} />
            </div>

            <div className="space-y-3">
              <p className="text-base font-semibold">Did they pay?</p>
              <PaymentInput total={total} value={payment} onChange={setPayment} />
            </div>
          </>
        )}
      </div>
    </ActionSheet>
  );
};

/* ------------------------------------------------------------------ */
/* Collect — money towards what they owe (part-payments, extra fees).  */
/* ------------------------------------------------------------------ */
export const CollectSheet = ({ open, onOpenChange, member, balance, onDone }) => {
  const [payment, setPayment] = useState(initialPayment());
  const [date, setDate] = useState(todayISO());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPayment(initialPayment(balance > 0 ? 'full' : 'other'));
    setDate(todayISO());
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const due = Math.max(balance, 0);
  const paid = paidTotal(payment, due);

  const save = async () => {
    setSaving(true);
    try {
      const payments = paymentsFrom(payment, due);
      const res = await axios.post('/api/payments', {
        memberId: member.id,
        payments,
        paymentDate: date,
        remarks: due > 0 ? 'Dues payment' : 'Advance'
      });
      toast.success(`${formatINR(paid)} saved`);
      onOpenChange(false);
      onDone({ paid, methods: methodsText(payments), account: res.data.account });
    } catch (error) {
      toast.error(errorText(error, 'Could not save the payment.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      title={due > 0 ? `Collect ${formatINR(due)}` : 'Take an advance'}
      description={due > 0 ? `${member.fullName} owes this from earlier` : `${member.fullName} owes nothing. Anything paid now is kept as advance.`}
      footer={
        <Button size="lg" className="w-full" disabled={paid <= 0 || !isPaymentValid(payment, due) || saving} onClick={save}>
          {saving ? 'Saving…' : paid > 0 ? `Save ${formatINR(paid)}` : 'Save payment'}
        </Button>
      }
    >
      <div className="space-y-5">
        <PaymentInput total={due} value={payment} onChange={setPayment} allowNone={false} fullLabel={`Paid all ${formatINR(due)}`} />
        <Field label="Date" htmlFor="collectDate">
          <Input id="collectDate" type="date" value={date} onChange={(e) => setDate(e.target.value || todayISO())} />
        </Field>
      </div>
    </ActionSheet>
  );
};


/* ------------------------------------------------------------------ */
/* Edit member details                                                 */
/* ------------------------------------------------------------------ */
export const EditMemberSheet = ({ open, onOpenChange, member, onDone }) => {
  const [form, setForm] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm({
      fullName: member.fullName || '',
      phone: localDigitsFromStored(member.phoneNumber),
      address: member.address || '',
      email: member.email || '',
      gender: member.gender || '',
      dateOfBirth: member.dateOfBirth ? member.dateOfBirth.split('T')[0] : '',
      emergencyContact: member.emergencyContact || '',
      joiningDate: member.joiningDate ? member.joiningDate.split('T')[0] : '',
      isActive: member.isActive
    });
    setPhoto(null);
    setPreview(member.photoUrl || null);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!form) return null;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const valid = form.fullName.trim().length > 1 && form.phone.length === 10;

  const onPhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhoto(file);
    const reader = new FileReader();
    reader.onloadend = () => setPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const save = async () => {
    setSaving(true);
    try {
      // The API clears any field that isn't sent, so always send them all.
      const data = new FormData();
      data.append('fullName', form.fullName.trim());
      data.append('phoneNumber', toStoredPhone(form.phone));
      data.append('address', form.address.trim());
      data.append('email', form.email.trim());
      data.append('gender', form.gender);
      data.append('dateOfBirth', form.dateOfBirth);
      data.append('emergencyContact', form.emergencyContact.trim());
      data.append('joiningDate', form.joiningDate);
      data.append('isActive', form.isActive);
      if (photo) data.append('photo', photo);

      await axios.put(`/api/members/${member.id}`, data, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Details saved');
      onOpenChange(false);
      onDone();
    } catch (error) {
      toast.error(errorText(error, 'Could not save the changes.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Edit details"
      footer={
        <Button size="lg" className="w-full" disabled={!valid || saving} onClick={save}>
          {saving ? 'Saving…' : 'Save changes'}
        </Button>
      }
    >
      <div className="space-y-5">
        <label className="flex items-center gap-4 cursor-pointer">
          {preview ? (
            <img src={preview} alt="" className="w-20 h-20 rounded-full object-cover" />
          ) : (
            <span className="w-20 h-20 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
              <Camera size={28} />
            </span>
          )}
          <span className="font-semibold text-primary">{preview ? 'Change photo' : 'Add photo'}</span>
          <input type="file" accept="image/*" onChange={onPhoto} className="sr-only" />
        </label>

        <Field label="Full name" htmlFor="editName">
          <Input id="editName" value={form.fullName} onChange={set('fullName')} autoCapitalize="words" />
        </Field>
        <Field label="Phone number" htmlFor="editPhone" error={form.phone.length !== 10 ? `${form.phone.length} of 10 digits` : null}>
          <div className="flex">
            <span className="h-12 px-4 flex items-center rounded-l-xl border border-r-0 border-input bg-muted font-medium">+91</span>
            <Input
              id="editPhone"
              type="tel"
              inputMode="numeric"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: digitsOnly(e.target.value).slice(0, 10) }))}
              className="rounded-l-none"
            />
          </div>
        </Field>
        <Field label="Area / address" htmlFor="editAddress">
          <Input id="editAddress" value={form.address} onChange={set('address')} autoCapitalize="words" />
        </Field>
        <Field label="Status" hint={!form.isActive ? 'Inactive members are hidden from fees due' : null}>
          <Chips
            options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' }
            ]}
            value={form.isActive ? 'active' : 'inactive'}
            onChange={(v) => setForm((f) => ({ ...f, isActive: v === 'active' }))}
          />
        </Field>
        <Field label="Gender">
          <Chips
            options={[
              { value: 'male', label: 'Male' },
              { value: 'female', label: 'Female' },
              { value: 'other', label: 'Other' }
            ]}
            value={form.gender}
            onChange={(v) => setForm((f) => ({ ...f, gender: f.gender === v ? '' : v }))}
          />
        </Field>
        <Field label="Date of birth" htmlFor="editDob">
          <Input id="editDob" type="date" value={form.dateOfBirth} onChange={set('dateOfBirth')} />
        </Field>
        <Field label="Joined on" htmlFor="editJoined">
          <Input id="editJoined" type="date" value={form.joiningDate} onChange={set('joiningDate')} />
        </Field>
        <Field label="Email" htmlFor="editEmail">
          <Input id="editEmail" type="email" inputMode="email" value={form.email} onChange={set('email')} />
        </Field>
        <Field label="Emergency contact" htmlFor="editEmergency">
          <Input id="editEmergency" value={form.emergencyContact} onChange={set('emergencyContact')} />
        </Field>
      </div>
    </ActionSheet>
  );
};

/* ------------------------------------------------------------------ */
/* Edit / delete a payment                                             */
/* ------------------------------------------------------------------ */
export const EditPaymentSheet = ({ payment, onOpenChange, onDone }) => {
  const open = !!payment;
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!payment) return;
    setForm({
      amount: String(Number(payment.amount)),
      paymentMethod: payment.paymentMethod || 'cash',
      paymentDate: payment.paymentDate.split('T')[0],
      remarks: payment.remarks || ''
    });
  }, [payment]);

  if (!form) return null;

  const save = async () => {
    setSaving(true);
    try {
      await axios.put(`/api/payments/${payment.id}`, form);
      toast.success('Payment updated');
      onOpenChange(false);
      onDone();
    } catch (error) {
      toast.error(errorText(error, 'Could not update the payment.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete this ${formatINR(payment.amount)} payment?`)) return;
    try {
      await axios.delete(`/api/payments/${payment.id}`);
      toast.success('Payment deleted');
      onOpenChange(false);
      onDone();
    } catch (error) {
      toast.error(errorText(error, 'Could not delete the payment.'));
    }
  };

  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Payment"
      footer={
        <div className="space-y-2">
          <Button size="lg" className="w-full" disabled={!(Number(form.amount) > 0) || saving} onClick={save}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
          <DeleteButton onClick={remove} label="Delete payment" />
        </div>
      }
    >
      <div className="space-y-5">
        <Field label="Amount" htmlFor="payAmount">
          <MoneyInput id="payAmount" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        </Field>
        <Field label="Paid by">
          <Chips options={ALL_PAY_METHODS} value={form.paymentMethod} onChange={(v) => setForm({ ...form, paymentMethod: v })} />
        </Field>
        <Field label="Date" htmlFor="payDate">
          <Input id="payDate" type="date" value={form.paymentDate} onChange={(e) => setForm({ ...form, paymentDate: e.target.value })} />
        </Field>
        <Field label="Note" htmlFor="payNote">
          <Input id="payNote" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
        </Field>
      </div>
    </ActionSheet>
  );
};

/* ------------------------------------------------------------------ */
/* Edit / delete a plan (membership record)                            */
/* ------------------------------------------------------------------ */
export const EditPlanSheet = ({ membership, onOpenChange, onDone }) => {
  const open = !!membership;
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!membership) return;
    setForm({
      planName: membership.planName,
      planDuration: String(membership.planDuration),
      planAmount: String(Number(membership.planAmount)),
      startDate: membership.startDate.split('T')[0],
      endDate: membership.endDate.split('T')[0],
      status: membership.status
    });
  }, [membership]);

  if (!form) return null;

  const valid = form.planName.trim() && form.startDate && form.endDate && form.endDate >= form.startDate && form.planAmount !== '';

  const save = async () => {
    setSaving(true);
    try {
      await axios.put(`/api/memberships/${membership.id}`, form);
      toast.success('Plan updated');
      onOpenChange(false);
      onDone();
    } catch (error) {
      toast.error(errorText(error, 'Could not update the plan.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete the ${membership.planName} plan record?`)) return;
    try {
      await axios.delete(`/api/memberships/${membership.id}`);
      toast.success('Plan deleted');
      onOpenChange(false);
      onDone();
    } catch (error) {
      toast.error(errorText(error, 'Could not delete the plan.'));
    }
  };

  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Edit plan"
      description="Fix a mistake in this plan record"
      footer={
        <div className="space-y-2">
          <Button size="lg" className="w-full" disabled={!valid || saving} onClick={save}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
          <DeleteButton onClick={remove} label="Delete plan record" />
        </div>
      }
    >
      <div className="space-y-5">
        <Field label="Plan name" htmlFor="planEditName">
          <Input id="planEditName" value={form.planName} onChange={(e) => setForm({ ...form, planName: e.target.value })} />
        </Field>
        <Field label="Price" htmlFor="planEditPrice">
          <MoneyInput id="planEditPrice" value={form.planAmount} onChange={(e) => setForm({ ...form, planAmount: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts" htmlFor="planEditStart">
            <Input id="planEditStart" type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          </Field>
          <Field label="Ends" htmlFor="planEditEnd">
            <Input id="planEditEnd" type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
          </Field>
        </div>
        <Field label="Status">
          <Chips
            options={[
              { value: 'active', label: 'Running' },
              { value: 'expired', label: 'Ended' },
              { value: 'cancelled', label: 'Cancelled' }
            ]}
            value={form.status}
            onChange={(v) => setForm({ ...form, status: v })}
          />
        </Field>
      </div>
    </ActionSheet>
  );
};

/* ------------------------------------------------------------------ */
/* Edit / delete a visit (attendance record)                           */
/* ------------------------------------------------------------------ */
const toLocalInput = (iso) => (iso ? format(new Date(iso), "yyyy-MM-dd'T'HH:mm") : '');

export const EditVisitSheet = ({ visit, onOpenChange, onDone }) => {
  const open = !!visit;
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visit) return;
    setForm({ checkIn: toLocalInput(visit.checkInTime), checkOut: toLocalInput(visit.checkOutTime) });
  }, [visit]);

  if (!form) return null;

  const save = async () => {
    setSaving(true);
    try {
      await axios.put(`/api/attendance/${visit.id}`, {
        checkInTime: new Date(form.checkIn).toISOString(),
        checkOutTime: form.checkOut ? new Date(form.checkOut).toISOString() : ''
      });
      toast.success('Visit updated');
      onOpenChange(false);
      onDone();
    } catch (error) {
      toast.error(errorText(error, 'Could not update the visit.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm('Delete this visit?')) return;
    try {
      await axios.delete(`/api/attendance/${visit.id}`);
      toast.success('Visit deleted');
      onOpenChange(false);
      onDone();
    } catch (error) {
      toast.error(errorText(error, 'Could not delete the visit.'));
    }
  };

  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Visit"
      footer={
        <div className="space-y-2">
          <Button size="lg" className="w-full" disabled={!form.checkIn || saving} onClick={save}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
          <DeleteButton onClick={remove} label="Delete visit" />
        </div>
      }
    >
      <div className="space-y-5">
        <Field label="Came in" htmlFor="visitIn">
          <Input id="visitIn" type="datetime-local" value={form.checkIn} onChange={(e) => setForm({ ...form, checkIn: e.target.value })} />
        </Field>
        <Field label="Left" htmlFor="visitOut" hint="Leave empty if they haven’t left yet">
          <Input id="visitOut" type="datetime-local" value={form.checkOut} onChange={(e) => setForm({ ...form, checkOut: e.target.value })} />
        </Field>
      </div>
    </ActionSheet>
  );
};

/* ------------------------------------------------------------------ */
/* Receipt — offered right after money is saved                        */
/* ------------------------------------------------------------------ */
export const ReceiptSheet = ({ receipt, onOpenChange, member, gymName }) => {
  if (!receipt) return null;
  const plan = receipt.plan || currentPlan(member);
  const balance = receipt.account?.balance ?? 0;
  const link = whatsappLink(
    member.phoneNumber,
    receiptMessage({
      memberName: member.fullName,
      gymName,
      paid: receipt.paid,
      methods: receipt.methods,
      planName: plan?.planName,
      planEnd: plan ? format(new Date(plan.endDate), 'd MMM yyyy') : null,
      balance
    })
  );

  return (
    <ActionSheet
      open
      onOpenChange={onOpenChange}
      title={`${formatINR(receipt.paid)} received`}
      description={
        balance > 0 ? `${formatINR(balance)} is still due` : balance < 0 ? `${formatINR(-balance)} kept as advance` : 'Nothing due now'
      }
      footer={
        <div className="space-y-2">
          {link && (
            <Button size="lg" className="w-full" asChild>
              <a href={link} target="_blank" rel="noreferrer" onClick={() => onOpenChange(false)}>
                <MessageCircle /> Send receipt on WhatsApp
              </a>
            </Button>
          )}
          <Button variant="ghost" className="w-full" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </div>
      }
    >
      <div className="flex justify-center py-2">
        <span className="w-16 h-16 rounded-full bg-success/10 text-success flex items-center justify-center">
          <CircleCheckBig size={32} />
        </span>
      </div>
    </ActionSheet>
  );
};

/* ------------------------------------------------------------------ */
/* Add a charge — PT, locker, products, admission, old dues…           */
/* ------------------------------------------------------------------ */
const CHARGE_TYPES = [
  { value: 'training', label: 'Personal training' },
  { value: 'locker', label: 'Locker' },
  { value: 'product', label: 'Supplements / product' },
  { value: 'admission', label: 'Admission fee' },
  { value: 'penalty', label: 'Late fee / penalty' },
  { value: 'opening_balance', label: 'Old dues (before GymKhata)' },
  { value: 'other', label: 'Something else' }
];

// `amount` matters for opening balances: negative = advance carried over from before GymKhata.
export const chargeLabel = (kind, amount = 0) => {
  if (kind === 'waiver') return 'Dues forgiven';
  if (kind === 'opening_balance' && Number(amount) < 0) return 'Advance (before GymKhata)';
  return CHARGE_TYPES.find((c) => c.value === kind)?.label || 'Charge';
};

export const AddChargeSheet = ({ open, onOpenChange, member, onDone }) => {
  const settings = useGymSettings();
  const [kind, setKind] = useState('training');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setKind('training');
    setAmount('');
    setNote('');
  }, [open]);

  const pick = (k) => {
    setKind(k);
    if (k === 'admission' && settings.admissionFee > 0 && !amount) setAmount(String(settings.admissionFee));
  };

  const save = async () => {
    setSaving(true);
    try {
      await axios.post('/api/charges', { memberId: member.id, kind, amount: Number(amount), description: note.trim() || undefined });
      toast.success(`${formatINR(amount)} added to what they owe`);
      onOpenChange(false);
      onDone();
    } catch (error) {
      toast.error(errorText(error, 'Could not add the charge.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Add a charge"
      description="Something they owe besides their plan"
      footer={
        <Button size="lg" className="w-full" disabled={!(Number(amount) > 0) || saving} onClick={save}>
          {saving ? 'Saving…' : Number(amount) > 0 ? `Add ${formatINR(amount)}` : 'Add charge'}
        </Button>
      }
    >
      <div className="space-y-5">
        <Field label="What for?">
          <Chips options={CHARGE_TYPES} value={kind} onChange={pick} />
        </Field>
        <Field
          label="Amount"
          htmlFor="chargeAmount"
          hint={kind === 'opening_balance' ? 'Money they already owed before you started using GymKhata' : null}
        >
          <MoneyInput id="chargeAmount" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Note (optional)" htmlFor="chargeNote">
          <Input id="chargeNote" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. 12 PT sessions" />
        </Field>
        <p className="text-sm text-muted-foreground">This is added to what they owe. Use “Collect money” when they pay.</p>
      </div>
    </ActionSheet>
  );
};

/* ------------------------------------------------------------------ */
/* Forgive dues — reduce what they owe without counting it as income   */
/* ------------------------------------------------------------------ */
export const WaiveSheet = ({ open, onOpenChange, member, balance, onDone }) => {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmount(balance > 0 ? String(balance) : '');
    setNote('');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = Number(amount) || 0;

  const save = async () => {
    setSaving(true);
    try {
      await axios.post('/api/charges', { memberId: member.id, kind: 'waiver', amount: value, description: note.trim() || undefined });
      toast.success(`${formatINR(value)} forgiven`);
      onOpenChange(false);
      onDone();
    } catch (error) {
      toast.error(errorText(error, 'Could not save.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Forgive dues"
      description={`${member.fullName} owes ${formatINR(balance)}. Forgiven money is not counted as collected.`}
      footer={
        <Button size="lg" className="w-full" disabled={value <= 0 || value > balance || saving} onClick={save}>
          {saving ? 'Saving…' : value > 0 ? `Forgive ${formatINR(value)}` : 'Forgive'}
        </Button>
      }
    >
      <div className="space-y-5">
        <Field label="Amount to forgive" htmlFor="waiveAmount" error={value > balance ? `They only owe ${formatINR(balance)}` : null}>
          <MoneyInput id="waiveAmount" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Reason (optional)" htmlFor="waiveNote">
          <Input id="waiveNote" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Discount, round-off" />
        </Field>
      </div>
    </ActionSheet>
  );
};

/* ------------------------------------------------------------------ */
/* Refund — give back advance, or unused fees when someone leaves      */
/* ------------------------------------------------------------------ */
export const RefundSheet = ({ open, onOpenChange, member, balance, onDone }) => {
  const advance = Math.max(-balance, 0);
  const [mode, setMode] = useState('advance');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(advance > 0 ? 'advance' : 'leaving');
    setAmount(advance > 0 ? String(advance) : '');
    setMethod('cash');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = Number(amount) || 0;
  const tooMuch = mode === 'advance' && value > advance;

  const save = async () => {
    setSaving(true);
    try {
      await axios.post('/api/refunds', { memberId: member.id, amount: value, method, leaving: mode === 'leaving' });
      toast.success(`${formatINR(value)} refund saved`);
      onOpenChange(false);
      onDone();
    } catch (error) {
      toast.error(errorText(error, 'Could not save the refund.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Give money back"
      description="Refunds are taken out of your collection totals"
      footer={
        <Button
          size="lg"
          variant={mode === 'leaving' ? 'destructive' : 'default'}
          className="w-full"
          disabled={value <= 0 || tooMuch || saving}
          onClick={save}
        >
          {saving ? 'Saving…' : value > 0 ? `Refund ${formatINR(value)}` : 'Refund'}
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="space-y-3">
          {advance > 0 && (
            <OptionCard
              selected={mode === 'advance'}
              onClick={() => {
                setMode('advance');
                setAmount(String(advance));
              }}
              title={`Return their advance (${formatINR(advance)})`}
              desc="Their plan stays as it is"
            />
          )}
          <OptionCard
            selected={mode === 'leaving'}
            onClick={() => {
              setMode('leaving');
              setAmount('');
            }}
            title="They are leaving the gym"
            desc="Return unused fees, end the plan today, mark inactive"
          />
        </div>
        <Field label="Amount" htmlFor="refundAmount" error={tooMuch ? `Their advance is ${formatINR(advance)}` : null}>
          <MoneyInput id="refundAmount" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Given back by">
          <Chips options={PAY_METHODS} value={method} onChange={setMethod} />
        </Field>
      </div>
    </ActionSheet>
  );
};

/* ------------------------------------------------------------------ */
/* Pause — travel, injury: the plan's end date moves out              */
/* ------------------------------------------------------------------ */
export const PauseSheet = ({ open, onOpenChange, plan, onDone }) => {
  const settings = useGymSettings();
  const [days, setDays] = useState('7');
  const [from, setFrom] = useState(todayISO());
  const [saving, setSaving] = useState(false);
  const pausedNow = !!plan?.pausedUntil && new Date(plan.pausedUntil) > new Date();
  const left = Math.max(settings.freezeMaxDays - (plan?.pausedDays || 0), 0);

  useEffect(() => {
    if (!open) return;
    setDays(String(Math.min(7, left) || ''));
    setFrom(todayISO());
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!plan) return null;

  const n = parseInt(days, 10) || 0;
  const newEnd = new Date(plan.endDate);
  newEnd.setDate(newEnd.getDate() + n);

  const run = async (path, body, message) => {
    setSaving(true);
    try {
      await axios.post(`/api/memberships/${plan.id}/${path}`, body);
      toast.success(message);
      onOpenChange(false);
      onDone();
    } catch (error) {
      toast.error(errorText(error, 'Could not change the plan.'));
    } finally {
      setSaving(false);
    }
  };

  if (pausedNow) {
    return (
      <ActionSheet
        open={open}
        onOpenChange={onOpenChange}
        title="Plan is paused"
        description={`Paused till ${format(new Date(plan.pausedUntil), 'd MMM yyyy')}. Back early? Resume, and the unused days come off the end date.`}
        footer={
          <Button size="lg" className="w-full" disabled={saving} onClick={() => run('resume', {}, 'Plan running again')}>
            {saving ? 'Saving…' : 'Resume now'}
          </Button>
        }
      />
    );
  }

  return (
    <ActionSheet
      open={open}
      onOpenChange={onOpenChange}
      title="Pause plan"
      description={
        left > 0 ? `Travelling or injured? Up to ${left} more day${left === 1 ? '' : 's'} for this plan.` : 'This plan has used all its pause days.'
      }
      footer={
        <Button
          size="lg"
          className="w-full"
          disabled={n <= 0 || n > left || saving}
          onClick={() => run('pause', { days: n, from }, `Paused for ${n} days`)}
        >
          {saving ? 'Saving…' : n > 0 ? `Pause for ${n} days` : 'Pause'}
        </Button>
      }
    >
      {left > 0 && (
        <div className="space-y-5">
          <Field label="How many days?">
            <Chips
              options={[7, 15, 30].filter((d) => d <= left).map((d) => ({ value: String(d), label: `${d} days` }))}
              value={days}
              onChange={setDays}
            />
            <Input type="number" inputMode="numeric" min="1" max={left} value={days} onChange={(e) => setDays(e.target.value)} aria-label="Days" />
          </Field>
          <Field label="From" htmlFor="pauseFrom">
            <Input id="pauseFrom" type="date" value={from} onChange={(e) => setFrom(e.target.value || todayISO())} />
          </Field>
          {n > 0 && n <= left && (
            <p className="font-medium">
              Plan will now end on <span className="text-primary">{format(newEnd, 'd MMM yyyy')}</span>
            </p>
          )}
        </div>
      )}
    </ActionSheet>
  );
};
