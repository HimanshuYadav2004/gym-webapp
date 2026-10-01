import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { digitsOnly, toStoredPhone } from '../utils/phone';
import AuthLayout, { AuthTitle, PasswordInput } from '../components/AuthLayout';
import { Field } from '../components/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const Register = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState({ fullName: '', phone: '', gymName: '', gymAddress: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const valid =
    form.fullName.trim() && form.phone.length === 10 && form.gymName.trim() && form.email.trim() && form.password.length >= 6;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await axios.post('/api/auth/register', {
        fullName: form.fullName.trim(),
        phoneNumber: toStoredPhone(form.phone),
        gymName: form.gymName.trim(),
        gymAddress: form.gymAddress.trim(),
        email: form.email.trim(),
        password: form.password
      });
      login(res.data.token, res.data.gymOwner);
      navigate('/pending-approval');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not register. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout wide>
      <AuthTitle title="Register your gym" subtitle="Takes a minute. We’ll approve you shortly after." />

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="space-y-5">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Your gym</p>
          <Field label="Gym name" htmlFor="gymName">
            <Input id="gymName" value={form.gymName} onChange={set('gymName')} autoCapitalize="words" placeholder="e.g. Iron Paradise Gym" required />
          </Field>
          <Field label="Gym address" htmlFor="gymAddress" hint="Optional">
            <Input id="gymAddress" value={form.gymAddress} onChange={set('gymAddress')} autoCapitalize="words" placeholder="e.g. SCO 45, Sector 34-A" />
          </Field>
        </section>

        <section className="space-y-5">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">You</p>
          <Field label="Your name" htmlFor="fullName">
            <Input id="fullName" value={form.fullName} onChange={set('fullName')} autoCapitalize="words" autoComplete="name" required />
          </Field>
          <Field label="Phone number" htmlFor="phone">
            <div className="flex">
              <span className="h-12 px-4 flex items-center rounded-l-xl border border-r-0 border-input bg-muted font-medium">+91</span>
              <Input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: digitsOnly(e.target.value).slice(0, 10) }))}
                placeholder="98765 43210"
                className="rounded-l-none"
                required
              />
            </div>
          </Field>
        </section>

        <section className="space-y-5">
          <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Sign-in details</p>
          <Field label="Email" htmlFor="email">
            <Input
              id="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              value={form.email}
              onChange={set('email')}
              placeholder="you@yourgym.in"
              required
            />
          </Field>
          <Field label="Password" htmlFor="password" hint="At least 6 characters">
            <PasswordInput id="password" value={form.password} onChange={set('password')} autoComplete="new-password" minLength={6} />
          </Field>
        </section>

        <Button type="submit" size="lg" className="w-full" disabled={!valid || loading}>
          {loading ? 'Creating your account…' : 'Create account'}
        </Button>
      </form>

      <p className="mt-8 text-center text-muted-foreground">
        Already registered?{' '}
        <Link to="/login" className="font-semibold text-primary">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Register;
