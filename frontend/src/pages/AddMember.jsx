import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  CircleCheckBig,
  MessageCircle,
  UserPlus,
  X
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { addDays, format } from 'date-fns';
import { useAuth } from '../context/AuthContext';
import { digitsOnly, toStoredPhone } from '../utils/phone';
import { formatINR } from '../utils/currency';
import { whatsappLink } from '@/lib/contact';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, Chips, SummaryRow } from '../components/form';
import PaymentInput, { initialPayment, paymentsFrom, paidTotal, isPaymentValid } from '../components/PaymentInput';
import { useGymSettings } from '@/lib/useGymSettings';
import { PlanPicker, usePlans, isPlanValid } from '../components/PlanPicker';

const STEPS = ['Details', 'Plan', 'Payment'];

const todayISO = () => format(new Date(), 'yyyy-MM-dd');

const emptyForm = {
  fullName: '',
  phone: '',
  address: '',
  photo: null,
  gender: '',
  dateOfBirth: '',
  email: '',
  emergencyContact: ''
};

const AddMember = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [step, setStep] = useState(0);
  const [form, setForm] = useState(emptyForm);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [showMore, setShowMore] = useState(false);

  const plans = usePlans();
  const [plan, setPlan] = useState(null); // { planName, planDuration, planAmount, custom? } | 'none'
  const [startDate, setStartDate] = useState(todayISO());

  const settings = useGymSettings();
  const [withFee, setWithFee] = useState(true);
  const [payment, setPayment] = useState(initialPayment());

  const [saving, setSaving] = useState(false);
  const [duplicate, setDuplicate] = useState(null);
  const [saved, setSaved] = useState(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const phoneDigits = digitsOnly(form.phone).slice(0, 10);
  const detailsOk = form.fullName.trim().length > 1 && phoneDigits.length === 10;

  const hasPlan = plan && plan !== 'none';
  const price = hasPlan ? Number(plan.planAmount) || 0 : 0;
  const planOk = plan === 'none' || isPlanValid(plan);

  // Today's bill: plan + (optional) admission fee. Paying less leaves dues,
  // paying more is kept as advance — the member's balance carries both.
  const fee = withFee ? settings.admissionFee : 0;
  const total = price + fee;
  const paidAmount = paidTotal(payment, total);
  const balance = Math.round((total - paidAmount) * 100) / 100;
  const paymentOk = isPaymentValid(payment, total);

  const endDate = hasPlan ? addDays(new Date(startDate), Number(plan.planDuration)) : null;

  const handlePhoto = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setForm((f) => ({ ...f, photo: file }));
    const reader = new FileReader();
    reader.onloadend = () => setPhotoPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const choosePlan = (p) => {
    setPlan(p);
    // Default to "paid in full" whenever the price changes.
    setPayment(initialPayment());
  };

  const skipPlan = () => {
    setPlan('none');
    setPayment(initialPayment(settings.admissionFee > 0 ? 'full' : 'none'));
    setStep(2);
  };

  const back = () => {
    if (step === 0) navigate(-1);
    else setStep((s) => s - 1);
  };

  const save = async () => {
    setSaving(true);
    setDuplicate(null);
    try {
      const data = new FormData();
      data.append('fullName', form.fullName.trim());
      data.append('phoneNumber', toStoredPhone(phoneDigits));
      if (form.address.trim()) data.append('address', form.address.trim());
      if (form.email.trim()) data.append('email', form.email.trim());
      if (form.gender) data.append('gender', form.gender);
      if (form.dateOfBirth) data.append('dateOfBirth', form.dateOfBirth);
      if (form.emergencyContact.trim()) data.append('emergencyContact', form.emergencyContact.trim());
      if (form.photo) data.append('photo', form.photo);

      if (hasPlan) {
        data.append('planName', plan.planName.trim());
        data.append('planDuration', String(plan.planDuration));
        data.append('planAmount', String(price));
        data.append('startDate', startDate);
      }
      if (fee > 0) data.append('admissionFee', String(fee));
      const payments = paymentsFrom(payment, total);
      if (payments.length) data.append('payments', JSON.stringify(payments));

      const res = await axios.post('/api/members/onboard', data, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setSaved(res.data.member);
    } catch (error) {
      if (error.response?.status === 409) {
        setDuplicate(error.response.data.existingMember);
      } else {
        toast.error(error.response?.data?.error || 'Could not save. Check your internet and try again.');
      }
    } finally {
      setSaving(false);
    }
  };

  const startOver = () => {
    setForm(emptyForm);
    setPhotoPreview(null);
    setShowMore(false);
    setPlan(null);
    setStartDate(todayISO());
    setPayment(initialPayment());
    setWithFee(true);
    setDuplicate(null);
    setSaved(null);
    setStep(0);
  };

  if (saved) {
    return <Success member={saved} gymName={user?.gymName} onAnother={startOver} />;
  }

  const nextDisabled = [!detailsOk, !planOk, !paymentOk || saving][step];
  const onNext = step < 2 ? () => setStep(step + 1) : save;
  const nextLabel = step < 2 ? 'Next' : saving ? 'Saving…' : 'Save member';

  return (
    <div className="max-w-xl mx-auto pb-28 md:pb-0">
      {/* Header + progress */}
      <div className="flex items-center gap-2 -ml-2 mb-4">
        <Button variant="ghost" size="icon" onClick={back} aria-label="Back">
          <ArrowLeft />
        </Button>
        <div className="flex-1">
          <h1 className="text-xl font-bold leading-tight">Add new member</h1>
          <p className="text-sm text-muted-foreground">
            Step {step + 1} of 3 · {STEPS[step]}
          </p>
        </div>
        <Button variant="ghost" size="icon" onClick={() => navigate('/members')} aria-label="Cancel">
          <X />
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-1.5 mb-6">
        {STEPS.map((s, i) => (
          <div key={s} className={cn('h-1.5 rounded-full', i <= step ? 'bg-primary' : 'bg-muted')} />
        ))}
      </div>

      {/* ---------- Step 1: who ---------- */}
      {step === 0 && (
        <div className="space-y-5">
          <h2 className="text-2xl font-bold">Who is joining?</h2>

          <div className="flex items-center gap-4">
            <label className="relative cursor-pointer shrink-0">
              {photoPreview ? (
                <img src={photoPreview} alt="" className="w-20 h-20 rounded-full object-cover" />
              ) : (
                <span className="w-20 h-20 rounded-full bg-muted flex items-center justify-center text-muted-foreground">
                  <Camera size={28} />
                </span>
              )}
              <input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
            </label>
            <div className="text-sm text-muted-foreground">
              <p className="font-semibold text-foreground">{photoPreview ? 'Photo added' : 'Add a photo'}</p>
              <p>Optional. Tap the circle to add one.</p>
            </div>
          </div>

          <Field label="Full name" htmlFor="fullName">
            <Input
              id="fullName"
              value={form.fullName}
              onChange={set('fullName')}
              autoCapitalize="words"
              autoComplete="off"
              placeholder="e.g. Rahul Sharma"
              autoFocus
            />
          </Field>

          <Field
            label="Phone number"
            htmlFor="phone"
            hint={form.phone && phoneDigits.length !== 10 ? `${phoneDigits.length} of 10 digits` : null}
          >
            <div className="flex">
              <span className="h-12 px-4 flex items-center rounded-l-xl border border-r-0 border-input bg-muted text-base font-medium">
                +91
              </span>
              <Input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="off"
                value={phoneDigits}
                onChange={(e) => setForm((f) => ({ ...f, phone: digitsOnly(e.target.value).slice(0, 10) }))}
                placeholder="98765 43210"
                className="rounded-l-none"
              />
            </div>
          </Field>

          <Field label="Area / address" htmlFor="address" hint="Helps you find them later by searching the area">
            <Input
              id="address"
              value={form.address}
              onChange={set('address')}
              autoCapitalize="words"
              autoComplete="off"
              placeholder="e.g. Sector 22, near bus stand"
            />
          </Field>

          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="flex items-center gap-1.5 text-primary font-semibold py-2"
          >
            <ChevronDown size={18} className={cn('transition-transform', showMore && 'rotate-180')} />
            {showMore ? 'Hide extra details' : 'More details (optional)'}
          </button>

          {showMore && (
            <div className="space-y-5 rounded-2xl bg-card border p-4">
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
              <Field label="Date of birth" htmlFor="dob">
                <Input id="dob" type="date" value={form.dateOfBirth} onChange={set('dateOfBirth')} />
              </Field>
              <Field label="Email" htmlFor="email">
                <Input id="email" type="email" inputMode="email" value={form.email} onChange={set('email')} placeholder="name@example.com" />
              </Field>
              <Field label="Emergency contact" htmlFor="emergency">
                <Input
                  id="emergency"
                  value={form.emergencyContact}
                  onChange={set('emergencyContact')}
                  placeholder="Name and phone"
                />
              </Field>
            </div>
          )}
        </div>
      )}

      {/* ---------- Step 2: plan ---------- */}
      {step === 1 && (
        <div className="space-y-5">
          <h2 className="text-2xl font-bold">Which plan?</h2>

          <PlanPicker
            plans={plans}
            plan={hasPlan ? plan : null}
            onChange={choosePlan}
            startDate={startDate}
            onStartDate={(v) => setStartDate(v || todayISO())}
          />

          <button type="button" onClick={skipPlan} className="w-full text-center text-muted-foreground font-medium py-3">
            Skip and add a plan later
          </button>
        </div>
      )}

      {/* ---------- Step 3: payment + summary ---------- */}
      {step === 2 && (
        <div className="space-y-5">
          <h2 className="text-2xl font-bold">Did they pay?</h2>

          {/* Today's bill */}
          <div className="rounded-2xl bg-card border divide-y">
            {hasPlan && <SummaryRow label={plan.planName} value={formatINR(price)} />}
            {settings.admissionFee > 0 && (
              <button type="button" onClick={() => setWithFee((v) => !v)} className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left">
                <span className="flex items-center gap-3">
                  <span
                    className={cn(
                      'w-5 h-5 rounded-md border-2 flex items-center justify-center',
                      withFee ? 'bg-primary border-primary text-primary-foreground' : 'border-input'
                    )}
                  >
                    {withFee && <Check size={13} strokeWidth={3} />}
                  </span>
                  <span className="text-muted-foreground">Admission fee</span>
                </span>
                <span className={cn('font-semibold', !withFee && 'text-muted-foreground line-through')}>{formatINR(settings.admissionFee)}</span>
              </button>
            )}
            <SummaryRow label="Total" value={formatINR(total)} />
          </div>

          <PaymentInput total={total} value={payment} onChange={setPayment} />

          {/* Summary */}
          <div className="rounded-2xl bg-card border divide-y">
            <SummaryRow label="Name" value={form.fullName.trim()} />
            <SummaryRow label="Phone" value={`+91 ${phoneDigits.slice(0, 5)} ${phoneDigits.slice(5)}`} />
            {form.address.trim() && <SummaryRow label="Area" value={form.address.trim()} />}
            <SummaryRow
              label="Plan"
              value={hasPlan ? `${plan.planName} · ${formatINR(price)}` : 'No plan yet'}
              sub={hasPlan && endDate ? `${format(new Date(startDate), 'd MMM')} – ${format(endDate, 'd MMM yyyy')}` : null}
            />
            <SummaryRow label="Paid now" value={paidAmount > 0 ? formatINR(paidAmount) : '—'} />
            {balance > 0 && <SummaryRow label="Will owe" value={formatINR(balance)} danger />}
            {balance < 0 && <SummaryRow label="Advance kept" value={formatINR(-balance)} />}
          </div>

          {duplicate && (
            <div className="rounded-2xl border border-warning/40 bg-warning/10 p-4">
              <p className="font-semibold">{duplicate.fullName} already has this phone number</p>
              <p className="text-sm text-muted-foreground mt-0.5 mb-3">
                They may already be a member. Open their profile to renew instead.
              </p>
              <div className="flex gap-2">
                <Button asChild>
                  <Link to={`/members/${duplicate.id}`}>Open {duplicate.fullName.split(' ')[0]}</Link>
                </Button>
                <Button variant="secondary" onClick={() => setStep(0)}>
                  Change number
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main action — pinned to the bottom on phones, where the thumb is */}
      <div className="fixed md:static inset-x-0 bottom-0 z-30 bg-background/95 backdrop-blur border-t md:border-0 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:p-0 md:mt-8">
        <div className="max-w-xl mx-auto">
          <Button size="lg" className="w-full" disabled={nextDisabled} onClick={onNext}>
            {step === 2 && !saving && <UserPlus />}
            {nextLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};

const Success = ({ member, gymName, onAnother }) => {
  const navigate = useNavigate();
  const membership = member.memberships?.[0];
  const first = member.fullName.split(' ')[0];
  const welcome = whatsappLink(
    member.phoneNumber,
    [
      `Welcome to ${gymName || 'the gym'}, ${first}! 💪`,
      membership
        ? `Your ${membership.planName} plan is active till ${format(new Date(membership.endDate), 'd MMM yyyy')}.`
        : null,
      'See you at the gym!'
    ]
      .filter(Boolean)
      .join(' ')
  );

  return (
    <div className="max-w-xl mx-auto text-center pt-6">
      <div className="w-20 h-20 mx-auto rounded-full bg-success/10 text-success flex items-center justify-center">
        <CircleCheckBig size={40} />
      </div>
      <h1 className="text-2xl font-bold mt-4">{first} is now a member!</h1>
      {membership ? (
        <p className="text-muted-foreground mt-1">
          {membership.planName} plan · till {format(new Date(membership.endDate), 'd MMM yyyy')}
        </p>
      ) : (
        <p className="text-muted-foreground mt-1">No plan added yet</p>
      )}

      <div className="space-y-3 mt-8 text-left">
        {welcome && (
          <Button asChild size="lg" variant="secondary" className="w-full">
            <a href={welcome} target="_blank" rel="noreferrer">
              <MessageCircle /> Send welcome on WhatsApp
            </a>
          </Button>
        )}
        <Button size="lg" className="w-full" onClick={onAnother}>
          <UserPlus /> Add another member
        </Button>
        <Button size="lg" variant="ghost" className="w-full" onClick={() => navigate(`/members/${member.id}`)}>
          Open {first}’s profile
        </Button>
      </div>
    </div>
  );
};

export default AddMember;
