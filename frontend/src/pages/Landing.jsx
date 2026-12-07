import { Link } from 'react-router-dom';
import { Users, IndianRupee, QrCode, MessageCircle, Check, ArrowRight, Smartphone } from 'lucide-react';
import { BrandMark } from '../components/AuthLayout';
import { Button } from '@/components/ui/button';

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

const steps = ['Register your gym', 'Add your members', 'Open GymKhata every morning'];

const Landing = () => (
  <div className="min-h-[100dvh] bg-background text-foreground">
    {/* Nav */}
    <header className="sticky top-0 z-40 bg-background/90 backdrop-blur border-b border-border/70 pt-[env(safe-area-inset-top)]">
      <div className="max-w-6xl mx-auto px-5 md:px-8 h-16 flex items-center justify-between">
        <BrandMark />
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" size="sm">
            <Link to="/login">Sign in</Link>
          </Button>
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link to="/register">Get started</Link>
          </Button>
        </div>
      </div>
    </header>

    {/* Hero */}
    <section className="max-w-6xl mx-auto px-5 md:px-8 pt-12 md:pt-20 pb-16 grid lg:grid-cols-[1.1fr_0.9fr] gap-14 items-center">
      <div>
        <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-card border text-sm font-medium text-muted-foreground">
          <span className="w-2 h-2 rounded-full bg-success" />
          Made for gyms in Chandigarh, Mohali &amp; Panchkula
        </span>
        <h1 className="text-[2.6rem] sm:text-6xl font-bold tracking-tight leading-[1.05] mt-6">
          Run your gym
          <br />
          <span className="text-primary">from your phone.</span>
        </h1>
        <p className="text-lg text-muted-foreground mt-5 max-w-md leading-relaxed">
          Members, fees and attendance in one app, so the paper register can go. If you can use WhatsApp, you can use GymKhata.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 mt-8">
          <Button asChild size="lg">
            <Link to="/register">
              Register your gym <ArrowRight />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link to="/login">I already have an account</Link>
          </Button>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 mt-8 text-muted-foreground">
          {['Works on any phone', 'Add to home screen like an app', 'Each gym sees only its own members'].map((t) => (
            <span key={t} className="flex items-center gap-2">
              <Check size={16} className="text-success" strokeWidth={3} /> {t}
            </span>
          ))}
        </div>
      </div>

      <PhonePreview />
    </section>

    {/* Features */}
    <section className="bg-card border-y border-border/70">
      <div className="max-w-6xl mx-auto px-5 md:px-8 py-16 md:py-24">
        <h2 className="text-3xl md:text-4xl font-bold tracking-tight max-w-xl">Fees, members and attendance, all from your phone.</h2>
        <div className="grid sm:grid-cols-2 gap-4 mt-10">
          {features.map((f) => (
            <div key={f.title} className="rounded-3xl bg-background p-6">
              <span className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                <f.icon size={22} />
              </span>
              <h3 className="text-xl font-bold mt-5">{f.title}</h3>
              <p className="text-muted-foreground mt-1.5 leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* How it works */}
    <section className="max-w-6xl mx-auto px-5 md:px-8 py-16 md:py-24 grid md:grid-cols-2 gap-10 items-center">
      <div>
        <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Start today in three steps.</h2>
        <ol className="mt-8 space-y-4">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-4">
              <span className="w-10 h-10 rounded-full bg-ink-950 text-white font-bold flex items-center justify-center shrink-0">{i + 1}</span>
              <span className="text-lg font-semibold">{s}</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="rounded-3xl bg-ink-950 text-white p-8 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-16 -right-10 w-56 h-56 rounded-full bg-primary-600/40 blur-3xl" />
        <Smartphone className="relative text-primary-300" size={32} />
        <p className="relative text-2xl font-bold mt-4">Keep it on your home screen</p>
        <p className="relative text-white/70 mt-2 leading-relaxed">
          Open GymKhata in your phone’s browser, tap Share, then “Add to Home Screen”. It opens like any other app.
        </p>
      </div>
    </section>

    {/* CTA */}
    <section className="max-w-6xl mx-auto px-5 md:px-8 pb-20">
      <div className="surface p-8 md:p-12 text-center">
        <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Stop chasing fees on paper</h2>
        <p className="text-muted-foreground mt-3">Register your gym. We check every new gym before it goes live.</p>
        <Button asChild size="lg" className="mt-8">
          <Link to="/register">
            Register your gym <ArrowRight />
          </Link>
        </Button>
      </div>
    </section>

    <footer className="border-t border-border/70">
      <div className="max-w-6xl mx-auto px-5 md:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <BrandMark />
        <p className="text-sm text-muted-foreground">&copy; {new Date().getFullYear()} GymKhata</p>
      </div>
    </footer>
  </div>
);

// A drawn (not screenshotted) phone showing the shape of the Home screen.
const PhonePreview = () => (
  <div className="relative mx-auto w-full max-w-[300px]" aria-hidden="true">
    <div className="pointer-events-none absolute -inset-10 bg-primary-500/15 blur-3xl rounded-full" />
    <div className="relative rounded-[2.5rem] bg-ink-950 p-2.5 shadow-2xl shadow-ink-950/30">
      <div className="rounded-[2rem] bg-background overflow-hidden">
        <div className="bg-ink-950 h-10" />
        <div className="p-4 space-y-3">
          <div className="h-3 w-20 rounded-full bg-muted" />
          <div className="h-5 w-36 rounded-full bg-foreground/80" />
          <div className="rounded-2xl bg-ink-950 p-4 space-y-3">
            <div className="h-2.5 w-24 rounded-full bg-white/30" />
            <div className="h-7 w-28 rounded-lg bg-white" />
            <div className="grid grid-cols-3 gap-1.5">
              {[0, 1, 2].map((i) => (
                <div key={i} className={`h-10 rounded-xl ${i === 2 ? 'bg-primary-500/40' : 'bg-white/10'}`} />
              ))}
            </div>
          </div>
          {[0, 1].map((i) => (
            <div key={i} className="rounded-2xl bg-card border p-3 space-y-2.5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-primary/15" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-2.5 w-20 rounded-full bg-foreground/70" />
                  <div className={`h-2 w-16 rounded-full ${i === 0 ? 'bg-destructive/50' : 'bg-warning/50'}`} />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div className="h-6 rounded-lg bg-muted" />
                <div className="h-6 rounded-lg bg-muted" />
                <div className="h-6 rounded-lg bg-primary" />
              </div>
            </div>
          ))}
        </div>
        <div className="border-t grid grid-cols-5 h-12 items-center px-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className={`mx-auto rounded-full ${i === 2 ? 'w-8 h-8 bg-primary' : 'w-5 h-5 bg-muted'}`} />
          ))}
        </div>
      </div>
    </div>
  </div>
);

export default Landing;
