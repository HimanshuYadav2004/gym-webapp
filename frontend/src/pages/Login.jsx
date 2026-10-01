import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import AuthLayout, { AuthTitle, PasswordInput } from '../components/AuthLayout';
import { Field } from '../components/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await axios.post('/api/auth/login', { email: email.trim(), password });
      login(res.data.token, res.data.gymOwner);
      navigate(res.data.gymOwner.isSuperAdmin ? '/admin/dashboard' : '/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not sign in. Check your email and password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <AuthTitle title="Welcome back" subtitle="Sign in to your gym" />

      <form onSubmit={handleSubmit} className="space-y-5">
        <Field label="Email" htmlFor="email">
          <Input
            id="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            placeholder="you@yourgym.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Field label="Password" htmlFor="password">
          <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <div className="flex justify-end -mt-2">
          <Link to="/forgot-password" className="text-sm font-semibold text-primary py-1">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={loading}>
          {loading ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-8 text-center text-muted-foreground">
        New here?{' '}
        <Link to="/register" className="font-semibold text-primary">
          Register your gym
        </Link>
      </p>
    </AuthLayout>
  );
};

export default Login;
