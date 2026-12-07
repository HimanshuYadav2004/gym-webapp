import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { Clock3, LogOut, ShieldX } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandMark } from '../components/AuthLayout';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

const POLL_INTERVAL = 5000;

const PendingApproval = () => {
  const { user, login, logout } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState(user?.licenseStatus || 'pending');
  const redirected = useRef(false);

  // Keep asking until an admin approves — then go straight in.
  useEffect(() => {
    const poll = async () => {
      try {
        const res = await axios.get('/api/auth/profile');
        const owner = res.data.gymOwner;
        setStatus(owner.licenseStatus);
        if ((owner.licenseStatus === 'trial' || owner.licenseStatus === 'active') && !redirected.current) {
          redirected.current = true;
          login(localStorage.getItem('token'), owner);
          toast.success('You’re approved! Welcome to GymKhata.');
          navigate('/dashboard');
        }
      } catch {
        // ignore transient poll failures
      }
    };
    poll();
    const interval = setInterval(poll, POLL_INTERVAL);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const rejected = status === 'rejected';

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <BrandMark className="justify-center mb-10" />

        <div className="surface p-6 text-center">
          <div
            className={cn(
              'w-16 h-16 rounded-full mx-auto mb-5 flex items-center justify-center',
              rejected ? 'bg-destructive/10 text-destructive' : 'bg-warning/10 text-warning'
            )}
          >
            {rejected ? <ShieldX size={30} /> : <Clock3 size={30} />}
          </div>

          {rejected ? (
            <>
              <h1 className="text-2xl font-bold tracking-tight">Not approved</h1>
              <p className="text-muted-foreground mt-2">
                The registration for <span className="font-semibold text-foreground">{user?.gymName}</span> wasn’t approved. Please contact
                the GymKhata team if you think this is a mistake.
              </p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold tracking-tight">Almost there!</h1>
              <p className="text-muted-foreground mt-2">
                We’re checking the details for <span className="font-semibold text-foreground">{user?.gymName}</span>. This page opens
                your gym by itself as soon as you’re approved, so you can keep it open.
              </p>
              <p className="flex items-center justify-center gap-2 mt-5 text-sm text-muted-foreground">
                <span className="w-2 h-2 rounded-full bg-warning animate-pulse" />
                Waiting for approval…
              </p>
            </>
          )}
        </div>

        <Button variant="ghost" className="w-full mt-4 text-muted-foreground" onClick={handleLogout}>
          <LogOut /> Log out
        </Button>
      </div>
    </div>
  );
};

export default PendingApproval;
