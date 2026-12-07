import { Link } from 'react-router-dom';
import { Users, IndianRupee, QrCode, MessageCircle, Check, ArrowRight, Smartphone, Phone, Plus } from 'lucide-react';
import { BrandMark } from '../components/AuthLayout';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { PhotoBackdrop, PhotoCard } from '../components/Photo';

// Real facts about the product, set as the big red numbers (no invented member counts).
const facts = [
  { value: '₹999', label: 'a month per gym' },
  { value: '14', label: 'day free trial' },
  { value: '3', label: 'steps to add a member' },
  { value: '1', label: 'tap to send a reminder' }
];

const features = [
  {
    icon: IndianRupee,
    title: 'Know who has to pay',
    text: 'Every morning, see whose plan ended or ends this week, and how much they owe.'
  },
  {
    icon: MessageCircle,
    title: 'Remind on WhatsApp',
    text: 'One tap opens WhatsApp with a polite fee reminder already written for you.'
  },
  {
    icon: Users,
    title: 'Add a member in a minute',
    text: 'Name, phone, plan and payment, saved together in three steps.'
  },
  {
    icon: QrCode,
    title: 'QR check-in at the door',
    text: 'Print one poster. Members scan it with their phone camera to mark attendance.'
  }
];

const steps = [
  { title: 'Register your gym', text: 'Gym name, your phone and a password. We check every new gym before it goes live.' },
  { title: 'Add your members', text: 'Type them in as they come, or send us your register and we bring it in for you.' },
  { title: 'Open it every morning', text: 'See who owes money, remind them on WhatsApp, and renew them at the desk.' }
];

const perks = [
  'Unlimited members, fees and attendance',
  'Fee reminders and receipts on WhatsApp',
  'QR check-in with a printable poster',
  'Running balance for every member: dues and advance',
  'Works on any phone. Add it to your home screen'
];

const Landing = () => (
  <div className="min-h-[100dvh] text-foreground overflow-x-hidden">
    {/* Nav */}
    <header className="sticky top-0 z-40 bg-background/75 backdrop-blur-xl border-b border-white/[0.06] pt-[env(safe-area-inset-top)]">
      <div className="max-w-6xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-4">
        <BrandMark />
        <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-muted-foreground">
          <a href="#features" className="hover:text-foreground transition-colors">Features</a>
          <a href="#how" className="hover:text-foreground transition-colors">How it works</a>
          <a href="#pricing" className="hover:text-foreground transition-colors">Pricing</a>
        </nav>
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link to="/register">Register your gym</Link>
          </Button>
        </div>
      </div>
    </header>

    {/* Hero */}
    <section className="relative overflow-hidden border-b border-white/[0.06]">
      <PhotoBackdrop src="/photos/hero.webp" mobileSrc="/photos/hero-m.webp" position="65% 40%" mobilePosition="50% 35%" />
      <div className="streaks" />
      <div className="relative max-w-6xl mx-auto px-5 md:px-8 pt-14 md:pt-24 pb-16 md:pb-24 grid lg:grid-cols-[1.15fr_0.85fr] gap-14 items-center">
        <div>
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.04] text-sm font-medium text-foreground/80">
            <span className="w-2 h-2 rounded-full bg-primary shadow-[0_0_10px_hsl(0_90%_55%)]" />
            Made for gyms in Chandigarh, Mohali &amp; Panchkula
          </span>
          <h1 className="display-caps text-[2.9rem] sm:text-7xl mt-7">
            <span className="text-primary">Run your gym</span>
            <br />
            from your phone
          </h1>
          <p className="text-lg text-foreground/70 mt-7 max-w-md leading-relaxed">
            Members, fees and attendance in one app, so the paper register can go. If you can use WhatsApp, you can use GymKhata.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 mt-9">
            <Button asChild size="lg" className="glow-red">
              <Link to="/register">
                Register your gym <ArrowRight />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="bg-transparent border-white/15 hover:bg-white/[0.06]">
              <Link to="/login">I already have an account</Link>
            </Button>
          </div>
        </div>

        <PhonePreview />
      </div>
    </section>

    {/* Facts */}
    <section className="max-w-6xl mx-auto px-5 md:px-8 py-14 grid grid-cols-2 md:grid-cols-4 gap-y-10 gap-x-6">
      {facts.map((f) => (
        <div key={f.label}>
          <p className="display text-5xl md:text-6xl text-primary tabular-nums">{f.value}</p>
          <p className="text-foreground/70 mt-3">{f.label}</p>
        </div>
      ))}
    </section>

    {/* Features */}
    <section id="features" className="border-y border-white/[0.06] bg-white/[0.015]">
      <div className="max-w-6xl mx-auto px-5 md:px-8 py-20 md:py-28">
        <div className="grid md:grid-cols-[0.8fr_1.2fr] gap-10 items-end">
          <PhotoCard src="/photos/training.webp" position="50% 30%" className="aspect-[4/5] max-h-[440px] w-full" />
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">What you get</p>
            <h2 className="display-caps text-4xl md:text-6xl mt-4 max-w-3xl">
              Your front desk.
              <br />
              <span className="tone-2">On your phone.</span>
            </h2>
          </div>
        </div>
        <div className="grid sm:grid-cols-2 gap-4 mt-12">
          {features.map((f) => (
            <div key={f.title} className="surface p-7 transition-colors hover:border-primary/40">
              <span className="w-12 h-12 rounded-2xl bg-primary/15 text-primary flex items-center justify-center ring-1 ring-primary/25">
                <f.icon size={22} />
              </span>
              <h3 className="text-xl font-bold mt-6">{f.title}</h3>
              <p className="text-foreground/65 mt-2 leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* How it works */}
    <section id="how" className="max-w-6xl mx-auto px-5 md:px-8 py-20 md:py-28 grid lg:grid-cols-[0.9fr_1.1fr] gap-12 items-start">
      <div className="lg:sticky lg:top-28">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">How it works</p>
        <h2 className="display-caps text-4xl md:text-6xl mt-4">
          Three steps.
          <br />
          <span className="tone-2">Start today.</span>
        </h2>
        <div className="surface p-6 mt-10 flex gap-4 items-start max-w-md">
          <Smartphone className="text-primary shrink-0 mt-0.5" size={24} />
          <p className="text-foreground/75 leading-relaxed">
            Open GymKhata in your phone’s browser, tap Share, then “Add to Home Screen”. It opens like any other app.
          </p>
        </div>
      </div>
      <ol className="space-y-4">
        {steps.map((s, i) => (
          <li
            key={s.title}
            className={cn(
              'rounded-3xl p-7 border flex gap-6 items-start',
              i === 0 ? 'bg-primary border-primary text-white glow-red' : 'surface'
            )}
          >
            <span className={cn('display text-5xl tabular-nums', i === 0 ? 'text-white' : 'text-primary')}>{String(i + 1).padStart(2, '0')}</span>
            <div>
              <h3 className="display-caps text-xl leading-tight">{s.title}</h3>
              <p className={cn('mt-2 leading-relaxed', i === 0 ? 'text-white/85' : 'text-foreground/65')}>{s.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>

    {/* Pricing */}
    <section id="pricing" className="border-t border-white/[0.06]">
      <div className="max-w-6xl mx-auto px-5 md:px-8 py-20 md:py-28 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Pricing</p>
          <h2 className="display-caps text-4xl md:text-6xl mt-4">
            One plan.
            <br />
            <span className="tone-2">Everything in it.</span>
          </h2>
          <p className="text-lg text-foreground/70 mt-6 max-w-md">Try it free for 14 days after we approve your gym. No card needed to register.</p>
        </div>
        <div className="relative overflow-hidden rounded-[2rem] border border-primary/40 p-8 md:p-10 bg-[linear-gradient(160deg,hsl(0_80%_50%/0.16),hsl(0_0%_100%/0.02))] glow-red">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-foreground/70">GymKhata</p>
          <p className="mt-4 flex items-end gap-2">
            <span className="display text-6xl">₹999</span>
            <span className="text-foreground/70 mb-1.5">/ month per gym</span>
          </p>
          <ul className="mt-8 space-y-3">
            {perks.map((p) => (
              <li key={p} className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-primary/20 text-primary flex items-center justify-center shrink-0 mt-0.5">
                  <Check size={14} strokeWidth={3} />
                </span>
                {p}
              </li>
            ))}
          </ul>
          <Button asChild size="lg" className="w-full mt-9">
            <Link to="/register">
              Start your free trial <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    </section>

    {/* Closing band */}
    <section className="relative overflow-hidden border-t border-white/[0.06]">
      <PhotoBackdrop src="/photos/interior.webp" mobileSrc="/photos/interior-m.webp" position="50% 60%" />
      <div className="streaks opacity-70" />
      <div className="relative max-w-6xl mx-auto px-5 md:px-8 py-20 md:py-28 text-center">
        <h2 className="display-caps text-4xl md:text-6xl">
          Stop chasing fees
          <br />
          <span className="text-primary">on paper</span>
        </h2>
        <p className="text-foreground/70 mt-6">Register your gym. We check every new gym before it goes live.</p>
        <Button asChild size="lg" className="mt-9 glow-red">
          <Link to="/register">
            Register your gym <ArrowRight />
          </Link>
        </Button>
      </div>
    </section>

    <footer className="border-t border-white/[0.06]">
      <div className="max-w-6xl mx-auto px-5 md:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <BrandMark />
        <p className="text-sm text-muted-foreground">&copy; {new Date().getFullYear()} GymKhata</p>
      </div>
    </footer>
  </div>
);

// A drawn phone showing the real Home screen layout: the collection ring and a member who owes.
const PhonePreview = () => (
  <div className="relative mx-auto w-full max-w-[310px]" aria-hidden="true">
    <div className="pointer-events-none absolute -inset-12 bg-primary-600/25 blur-3xl rounded-full" />
    <div className="relative rounded-[2.6rem] bg-[#111216] p-2.5 shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8),inset_0_0_0_2px_#2b2d34] rotate-[2deg]">
      <div className="rounded-[2.1rem] overflow-hidden bg-[radial-gradient(120%_60%_at_85%_-5%,#3a1410,transparent_55%),#0c0c11] p-4 pt-9 space-y-3">
        <p className="display-caps text-[1.15rem] leading-tight">
          Good evening,
          <br />
          <span className="tone-2">Karan</span>
        </p>
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 flex items-center gap-3.5">
          <svg viewBox="0 0 100 100" className="w-[72px] h-[72px] -rotate-90 shrink-0">
            <defs>
              <linearGradient id="preview-ember" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ffb347" />
                <stop offset="1" stopColor="#e0312a" />
              </linearGradient>
            </defs>
            <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
            <circle cx="50" cy="50" r="42" fill="none" stroke="url(#preview-ember)" strokeWidth="10" strokeLinecap="round" strokeDasharray="263.9" strokeDashoffset="74" />
          </svg>
          <div>
            <p className="text-[10px] uppercase tracking-[0.14em] text-white/50">Collected in October</p>
            <p className="display text-2xl mt-1">₹48,600</p>
            <p className="text-[11px] text-white/60 mt-1">
              <span className="text-primary-300 font-bold">₹19,400</span> still to collect
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            ['212', 'Members'],
            ['38', 'Came today'],
            ['14', 'Fees due']
          ].map(([v, l], i) => (
            <div key={l} className={cn('rounded-xl p-2.5 border', i === 2 ? 'bg-primary/20 border-primary/30' : 'bg-white/[0.04] border-white/[0.07]')}>
              <p className={cn('display text-base', i === 2 && 'text-primary-300')}>{v}</p>
              <p className="text-[9px] text-white/55 mt-1">{l}</p>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.04] p-3 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-500 to-primary-800 grid place-items-center text-xs font-bold">AV</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold">Aman Verma</p>
              <p className="text-[11px] text-primary-300">Plan ended 2 days ago</p>
            </div>
            <p className="display text-sm">₹1,500</p>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
            <span className="h-8 rounded-lg bg-white/[0.07] flex items-center justify-center gap-1">
              <Phone size={12} /> Call
            </span>
            <span className="h-8 rounded-lg bg-white/[0.07] flex items-center justify-center gap-1">
              <MessageCircle size={12} /> Remind
            </span>
            <span className="h-8 rounded-lg bg-primary flex items-center justify-center">Renew</span>
          </div>
        </div>
        <div className="flex items-center justify-around pt-1 pb-1 text-white/40">
          <span className="w-5 h-5 rounded-md bg-white/15" />
          <span className="w-5 h-5 rounded-md bg-white/15" />
          <span className="w-10 h-10 -mt-3 rounded-2xl bg-primary grid place-items-center text-white">
            <Plus size={18} strokeWidth={3} />
          </span>
          <span className="w-5 h-5 rounded-md bg-white/15" />
          <span className="w-5 h-5 rounded-md bg-white/15" />
        </div>
      </div>
    </div>
  </div>
);

export default Landing;
