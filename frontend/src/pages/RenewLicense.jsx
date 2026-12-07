import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { ShieldAlert, Check, LogOut, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatINR } from '../utils/currency';
import { loadRazorpayScript } from '../utils/loadRazorpay';
import { BrandMark } from '../components/AuthLayout';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

const perks = [
  'Unlimited members, fees and attendance',
  'Members check in by scanning your QR',
  'Fee reminders on WhatsApp in one tap'
];

const RenewLicense = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [license, setLicense] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    axios
      .get('/api/license')
      .then((res) => {
        const lic = res.data.license;
        // Same rule as the backend license gate — an active owner has nothing to pay for here.
        const active =
          lic.licenseStatus !== 'suspended' &&
          !(lic.licenseExpiresAt && new Date(lic.licenseExpiresAt) < new Date());
        if (active) {
          navigate('/dashboard', { replace: true });
          return;
        }
        setLicense(lic);
      })
      .catch(() => toast.error('Failed to load license status'))
      .finally(() => setLoading(false));
  }, []);

  const handlePay = async () => {
    setPaying(true);
    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        toast.error('Could not open the payment page. Check your internet and try again.');
        setPaying(false);
        return;
      }

      const { data: order } = await axios.post('/api/license/order');

      const checkout = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.orderId,
        name: 'GymKhata',
        description: `${license?.licensePlan || 'Monthly'} plan renewal for ${order.gymName}`,
        prefill: {
          name: order.gymName,
          email: order.email,
          contact: order.phoneNumber
        },
        theme: { color: '#dc2626' },
        handler: async (response) => {
          try {
            const res = await axios.post('/api/license/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            });
            toast.success('Payment received. Welcome back!');
            setLicense(res.data.license);
            setTimeout(() => navigate('/dashboard'), 900);
          } catch (error) {
            toast.error(error.response?.data?.error || 'Payment verification failed');
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => setPaying(false)
        }
      });

      checkout.on('payment.failed', (response) => {
        console.error('Razorpay payment.failed:', response.error);
        const reason = response.error?.description || response.error?.reason || 'Payment failed';
        toast.error(reason);
        setPaying(false);
      });

      checkout.open();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not start payment');
      setPaying(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isExpired = license?.licenseExpiresAt && new Date(license.licenseExpiresAt) < new Date();
  const suspended = license?.licenseStatus === 'suspended';
  const price = formatINR(license?.licenseAmount || 999);

  return (
    <div className="min-h-[100dvh] bg-background text-foreground flex flex-col items-center px-5 pt-[calc(2.5rem+env(safe-area-inset-top))] pb-10">
      <div className="w-full max-w-md">
        <BrandMark className="justify-center mb-10" />

        {loading ? (
          <Skeleton className="h-96 rounded-3xl" />
        ) : (
          <div className="surface p-6">
            <div className="w-14 h-14 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center mb-4">
              <ShieldAlert size={26} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">
              {suspended ? 'Your access is paused' : isExpired ? 'Your plan has ended' : 'Renew your plan'}
            </h1>
            <p className="text-muted-foreground mt-1">
              {isExpired && !suspended
                ? `${user?.gymName || 'Your gym'}'s GymKhata plan ended on ${format(new Date(license.licenseExpiresAt), 'd MMMM yyyy')}. Your data is safe. Pay to continue.`
                : `Pay to continue using GymKhata for ${user?.gymName || 'your gym'}. Your data is safe.`}
            </p>

            <div className="rounded-2xl bg-muted/60 p-5 my-6">
              <p className="text-sm font-semibold text-muted-foreground">{license?.licensePlan || 'Monthly'} plan</p>
              <p className="text-4xl font-bold tracking-tight tabular-nums mt-1">{price}</p>
              <p className="text-sm text-muted-foreground">for 30 days</p>
            </div>

            <ul className="space-y-3 mb-6">
              {perks.map((p) => (
                <li key={p} className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-success/10 text-success flex items-center justify-center shrink-0">
                    <Check size={14} strokeWidth={3} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>

            <Button size="lg" className="w-full" onClick={handlePay} disabled={paying}>
              {paying ? 'Opening payment…' : `Pay ${price} and continue`}
            </Button>
            <p className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground mt-3">
              <Lock size={14} /> Secure payment by Razorpay · UPI, cards, netbanking
            </p>
          </div>
        )}

        <Button variant="ghost" className="w-full mt-4 text-muted-foreground" onClick={handleLogout}>
          <LogOut /> Log out
        </Button>
      </div>
    </div>
  );
};

export default RenewLicense;
