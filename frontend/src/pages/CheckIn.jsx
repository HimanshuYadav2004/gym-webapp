import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { Dumbbell, CheckCircle2, Flame, Clock, ArrowRight, Check } from 'lucide-react';
import { format } from 'date-fns';
import { digitsOnly } from '../utils/phone';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import MemberAvatar from '../components/MemberAvatar';

// Public page a member reaches by scanning the gym's QR: phone -> "is this you?" -> done.
const CheckIn = () => {
  const { gymOwnerId } = useParams();
  const [gym, setGym] = useState(null);
  const [gymError, setGymError] = useState(false);

  const [step, setStep] = useState('phone'); // phone -> confirm -> done
  const [phone, setPhone] = useState('');
  const [matches, setMatches] = useState([]);
  const [selected, setSelected] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    axios
      .get(`/api/checkin/gym/${gymOwnerId}`)
      .then((res) => setGym(res.data.gym))
      .catch(() => setGymError(true));
  }, [gymOwnerId]);

  const lookup = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await axios.post('/api/checkin/lookup', { gymOwnerId, phoneNumber: phone });
      setMatches(res.data.members);
      setSelected(res.data.members.length === 1 ? res.data.members[0] : null);
      setStep('confirm');
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const getPosition = () =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('unsupported'));
      navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 });
    });

  const confirm = async () => {
    setLoading(true);
    setError('');
    try {
      let coords = {};
      if (gym?.locationRequired) {
        try {
          const pos = await getPosition();
          coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        } catch {
          setError('This gym needs your location to check you in. Please allow it and try again.');
          setLoading(false);
          return;
        }
      }
      const res = await axios.post('/api/checkin/confirm', { memberId: selected.id, gymOwnerId, ...coords });
      setResult(res.data);
      setStep('done');
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setStep('phone');
    setPhone('');
    setMatches([]);
    setSelected(null);
    setResult(null);
    setError('');
  };

  const first = (name) => name.split(' ')[0];

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col items-center px-5 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-10">
      <div className="w-full max-w-sm">
        {/* Gym header */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-800 text-white flex items-center justify-center mb-4 glow-red">
            <Dumbbell size={28} />
          </div>
          {gymError ? (
            <p className="text-destructive font-medium">This check-in link isn’t valid. Please ask the front desk.</p>
          ) : gym ? (
            <>
              <h1 className="text-2xl font-bold tracking-tight">{gym.gymName}</h1>
              <p className="text-muted-foreground">Check in for today’s workout</p>
            </>
          ) : (
            <>
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-4 w-40 mt-2" />
            </>
          )}
        </div>

        {gym && step === 'phone' && (
          <form onSubmit={lookup} className="surface p-5 space-y-4">
            <label htmlFor="phone" className="block text-lg font-semibold">
              Your phone number
            </label>
            <div className="flex">
              <span className="h-14 px-4 flex items-center rounded-l-2xl border border-r-0 border-input bg-muted text-lg font-medium">
                +91
              </span>
              <Input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="98765 43210"
                value={phone}
                onChange={(e) => setPhone(digitsOnly(e.target.value).slice(0, 10))}
                className="h-14 rounded-l-none rounded-r-2xl text-lg"
                autoFocus
              />
            </div>
            {error && <p className="text-destructive">{error}</p>}
            <Button type="submit" size="lg" className="w-full" disabled={loading || phone.length < 10}>
              {loading ? 'Finding you…' : 'Next'} {!loading && <ArrowRight />}
            </Button>
          </form>
        )}

        {step === 'confirm' && (
          <div className="surface p-5">
            {matches.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">No member found with this number. Please ask the front desk.</p>
            ) : matches.length > 1 ? (
              <>
                <p className="text-lg font-semibold mb-3">Which one is you?</p>
                <div className="space-y-2">
                  {matches.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setSelected(m)}
                      className={cn(
                        'w-full flex items-center gap-3 p-3 rounded-2xl border-2 text-left transition-colors',
                        selected?.id === m.id ? 'border-primary bg-primary/5' : 'border-border active:bg-accent'
                      )}
                    >
                      <MemberAvatar member={m} className="w-11 h-11" />
                      <span className="flex-1 font-semibold">{m.fullName}</span>
                      {selected?.id === m.id && <Check className="text-primary" size={20} />}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center text-center py-2">
                <MemberAvatar member={selected} className="w-24 h-24 text-3xl mb-4" />
                <p className="text-muted-foreground">Is this you?</p>
                <p className="text-2xl font-bold mt-0.5">{selected.fullName}</p>
              </div>
            )}

            {error && <p className="text-destructive mt-4 text-center">{error}</p>}

            <div className="space-y-2 mt-6">
              {matches.length > 0 && (
                <Button size="lg" className="w-full" onClick={confirm} disabled={loading || !selected}>
                  {loading ? 'Checking in…' : 'Yes, check me in'}
                </Button>
              )}
              <Button variant="ghost" className="w-full text-muted-foreground" onClick={reset}>
                Use a different number
              </Button>
            </div>
          </div>
        )}

        {step === 'done' && result && (
          <div className="surface p-6 text-center">
            <div
              className={cn(
                'w-20 h-20 rounded-full mx-auto mb-5 flex items-center justify-center',
                result.alreadyCheckedIn ? 'bg-sky-400/15 text-sky-400' : 'bg-success/10 text-success'
              )}
            >
              <CheckCircle2 size={40} />
            </div>

            {result.alreadyCheckedIn ? (
              result.stillIn ? (
                <>
                  <p className="text-2xl font-bold">You’re already in!</p>
                  <p className="text-muted-foreground mt-2">
                    {first(result.member.fullName)}, you checked in today at {format(new Date(result.checkInTime), 'h:mm a')}.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-2xl font-bold">See you tomorrow!</p>
                  <p className="text-muted-foreground mt-2">
                    {first(result.member.fullName)}, you already came today ({format(new Date(result.checkInTime), 'h:mm a')} –{' '}
                    {format(new Date(result.checkOutTime), 'h:mm a')}).
                  </p>
                </>
              )
            ) : (
              <>
                <p className="text-2xl font-bold">You’re checked in!</p>
                <p className="text-muted-foreground mt-2">Welcome, {first(result.member.fullName)}. Have a great workout 💪</p>
                <div className="flex items-center justify-center gap-6 mt-5 pt-5 border-t border-border/70">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Clock size={16} /> {format(new Date(result.checkInTime), 'h:mm a')}
                  </span>
                  <span className="flex items-center gap-2 font-semibold text-primary">
                    <Flame size={16} /> Visit #{result.visitCount}
                  </span>
                </div>
              </>
            )}

            {result.planEnded && (
              <div className="mt-5 rounded-2xl bg-warning/10 text-left p-4">
                <p className="font-semibold text-warning">Your plan has ended</p>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {result.planEndDate ? `It ended on ${format(new Date(result.planEndDate), 'd MMM yyyy')}. ` : ''}Please renew at the front desk today.
                </p>
              </div>
            )}

            <Button variant="ghost" className="w-full mt-6 text-muted-foreground" onClick={reset}>
              Check in someone else
            </Button>
          </div>
        )}
      </div>
    </div>
  );
};

export default CheckIn;
