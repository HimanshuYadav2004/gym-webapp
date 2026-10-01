import { useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import axios from 'axios';
import AuthLayout, { AuthTitle, PasswordInput } from '../components/AuthLayout';
import { Field } from '../components/form';
import { Button } from '@/components/ui/button';

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = searchParams.get('token');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const mismatch = confirm.length > 0 && password !== confirm;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirm) return;
    setLoading(true);
    try {
      await axios.post('/api/auth/reset-password', { token, newPassword: password });
      toast.success('Password changed — please sign in');
      navigate('/login');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not change the password');
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <AuthLayout>
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mx-auto mb-5">
            <ShieldAlert size={30} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">This link doesn’t work</h1>
          <p className="text-muted-foreground mt-2">It may be incomplete or too old.</p>
          <Button asChild size="lg" className="w-full mt-8">
            <Link to="/forgot-password">Get a new link</Link>
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <AuthTitle title="Set a new password" subtitle="Choose a password you’ll remember." />
      <form onSubmit={handleSubmit} className="space-y-5">
        <Field label="New password" htmlFor="password" hint="At least 6 characters">
          <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={6} autoFocus />
        </Field>
        <Field label="Type it again" htmlFor="confirm" error={mismatch ? 'The two passwords don’t match' : null}>
          <PasswordInput id="confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" minLength={6} />
        </Field>
        <Button type="submit" size="lg" className="w-full" disabled={loading || password.length < 6 || password !== confirm}>
          {loading ? 'Saving…' : 'Save new password'}
        </Button>
      </form>
    </AuthLayout>
  );
};

export default ResetPassword;
