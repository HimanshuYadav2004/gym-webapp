import { useEffect, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { formatINR } from '../utils/currency';
import { digitsOnly, localDigitsFromStored, toStoredPhone } from '../utils/phone';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import ActionSheet from './ActionSheet';
import { Field, Chips, OptionCard, MoneyInput, PAY_METHODS } from './form';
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
/* Renew — pick a plan, then record what they paid, in one save.       */
/* ------------------------------------------------------------------ */
export const RenewSheet = ({ open, onOpenChange, member, onDone }) => {
  const plans = usePlans();
  const current = member.memberships?.[0];
  const [plan, setPlan] = useState(null);
  const [startDate, setStartDate] = useState(todayISO());
  const [payChoice, setPayChoice] = useState('full');
  const [partAmount, setPartAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [saving, setSaving] = useState(false);

  // Fresh form each time it opens: same plan as last time, starting when it ends.
  useEffect(() => {
    if (!open) return;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const continues = current && new Date(current.endDate) > today;
    setStartDate(continues ? toISODate(current.endDate) : todayISO());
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
    setPayChoice('full');
    setPartAmount('');
    setMethod('cash');
    // Re-run once the gym's own prices arrive, so the current plan matches a card.
  }, [open, plans]); // eslint-disable-line react-hooks/exhaustive-deps

  const price = plan ? Number(plan.planAmount) || 0 : 0;
  const paid = payChoice === 'full' ? price : payChoice === 'part' ? Number(partAmount) || 0 : 0;
  const continues = current && toISODate(current.endDate) === startDate;
  const valid = isPlanValid(plan) && (payChoice !== 'part' || (paid > 0 && paid <= price));

  const save = async () => {
    setSaving(true);
    try {
      await axios.post('/api/memberships/renew-and-collect', {
        memberId: member.id,
        planName: plan.planName.trim(),
        planDuration: plan.planDuration,
        planAmount: price,
        startDate,
        amountPaid: paid,
        paymentMethod: method
      });
      toast.success(`${member.fullName.split(' ')[0]}’s plan renewed`);
      onOpenChange(false);
      onDone();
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
            setPayChoice('full');
          }}
          startDate={startDate}
          onStartDate={(v) => setStartDate(v || todayISO())}
          startHint={continues ? 'Starts when the current plan ends' : null}
        />

        {plan && (
          <div className="space-y-3">
            <p className="text-base font-semibold">Did they pay?</p>
            <OptionCard selected={payChoice === 'full'} onClick={() => setPayChoice('full')} title={`Yes, paid ${formatINR(price)}`} />
            <OptionCard selected={payChoice === 'part'} onClick={() => setPayChoice('part')} title="Paid part of it" />
            <OptionCard selected={payChoice === 'none'} onClick={() => setPayChoice('none')} title="Not yet" />
            {payChoice === 'part' && (
              <Field label="How much?" htmlFor="renewPart" error={paid > price ? `More than the plan price (${formatINR(price)})` : null}>
                <MoneyInput id="renewPart" min="1" value={partAmount} onChange={(e) => setPartAmount(e.target.value)} autoFocus />
              </Field>
            )}
            {paid > 0 && (
              <Field label="Paid by">
                <Chips options={PAY_METHODS} value={method} onChange={setMethod} />
              </Field>
            )}
          </div>
        )}
      </div>
    </ActionSheet>
  );
};

/* ------------------------------------------------------------------ */
/* Collect — record money received (e.g. the rest of a part-payment). */
/* ------------------------------------------------------------------ */
export const CollectSheet = ({ open, onOpenChange, member, balance, onDone }) => {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAmount(balance > 0 ? String(balance) : '');
    setMethod('cash');
    setDate(todayISO());
    setNote(balance > 0 ? 'Balance payment' : '');
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const value = Number(amount) || 0;

  const save = async () => {
    setSaving(true);
    try {
      await axios.post('/api/payments', {
        memberId: member.id,
        amount: value,
        paymentMethod: method,
        paymentDate: date,
        remarks: note.trim() || undefined
      });
      toast.success(`${formatINR(value)} saved`);
      onOpenChange(false);
      onDone();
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
      title="Collect money"
      description={balance > 0 ? `${formatINR(balance)} is still to pay for the current plan` : `From ${member.fullName}`}
      footer={
        <Button size="lg" className="w-full" disabled={value <= 0 || saving} onClick={save}>
          {saving ? 'Saving…' : value > 0 ? `Save ${formatINR(value)}` : 'Save payment'}
        </Button>
      }
    >
      <div className="space-y-5">
        <Field label="Amount" htmlFor="collectAmount">
          <MoneyInput id="collectAmount" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Paid by">
          <Chips options={PAY_METHODS} value={method} onChange={setMethod} />
        </Field>
        <Field label="Date" htmlFor="collectDate">
          <Input id="collectDate" type="date" value={date} onChange={(e) => setDate(e.target.value || todayISO())} />
        </Field>
        <Field label="Note (optional)" htmlFor="collectNote">
          <Input id="collectNote" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Balance payment" />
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
