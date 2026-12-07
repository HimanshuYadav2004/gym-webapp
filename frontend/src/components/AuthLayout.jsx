import { useState } from 'react';
import { Dumbbell, Check, Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PhotoBackdrop } from './Photo';
import { Input } from '@/components/ui/input';

const features = [
  'See who has to pay this week',
  'Add a member and their fees in one go',
  'Members check in by scanning a QR'
];

export const BrandMark = ({ className }) => (
  <div className={cn('flex items-center gap-3', className)}>
    <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-primary-500 to-primary-800 text-white flex items-center justify-center glow-red">
      <Dumbbell size={22} />
    </span>
    <span className="display text-lg tracking-tight">
      GYM<span className="text-primary">KHATA</span>
    </span>
  </div>
);

// Form panel; on wide screens a poster panel with drawn light streaks sits on the left.
const AuthLayout = ({ children, wide = false }) => (
  <div className="min-h-[100dvh] flex text-foreground">
    <div className="hidden lg:flex lg:w-[44%] relative overflow-hidden bg-black text-white flex-col justify-between p-12 shrink-0 border-r border-white/[0.06]">
      <PhotoBackdrop src="/photos/training.webp" position="50% 20%" />
      <div className="streaks" />

      <BrandMark className="relative" />

      <div className="relative">
        <h2 className="display-caps text-5xl mb-6">
          <span className="text-primary">Run your gym</span>
          <br />
          from your phone
        </h2>
        <p className="text-white/60 max-w-sm leading-relaxed">Members, fees and attendance, easy enough for anyone at the front desk.</p>
        <div className="mt-8 space-y-3">
          {features.map((f) => (
            <div key={f} className="flex items-center gap-3 text-white/80">
              <span className="w-6 h-6 rounded-full bg-primary-500/20 text-primary-300 flex items-center justify-center shrink-0">
                <Check size={14} strokeWidth={3} />
              </span>
              {f}
            </div>
          ))}
        </div>
      </div>

      <p className="relative text-sm text-white/40">&copy; {new Date().getFullYear()} GymKhata</p>
    </div>

    <div className="flex-1 flex flex-col items-center justify-center px-5 py-10 pt-[calc(2.5rem+env(safe-area-inset-top))]">
      <div className={cn('w-full', wide ? 'max-w-xl' : 'max-w-sm')}>
        <BrandMark className="lg:hidden justify-center mb-10" />
        {children}
      </div>
    </div>
  </div>
);

// Password field with a show/hide eye — fewer "wrong password" mistakes on phones.
export const PasswordInput = ({ id, value, onChange, autoComplete = 'current-password', autoFocus, minLength }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        minLength={minLength}
        required
        className="pr-12"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-lg text-muted-foreground active:bg-accent"
      >
        {show ? <EyeOff size={20} /> : <Eye size={20} />}
      </button>
    </div>
  );
};

export const AuthTitle = ({ title, subtitle }) => (
  <div className="mb-8">
    <h1 className="text-[1.75rem] font-bold tracking-tight">{title}</h1>
    {subtitle && <p className="text-muted-foreground mt-1">{subtitle}</p>}
  </div>
);

export default AuthLayout;
