import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  CalendarCheck,
  BellRing,
  ChevronRight,
  PartyPopper,
  UserPlus,
  QrCode,
  RefreshCw,
  ArrowDownLeft
} from 'lucide-react';
import axios from 'axios';
import { format } from 'date-fns';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatPaymentMethod } from '../utils/currency';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import DueCard from '../components/DueCard';

const greeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await axios.get('/api/dashboard/stats');
      setData(res.data);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const firstName = user?.fullName?.split(' ')[0] || '';

  if (loading) return <HomeSkeleton />;

  if (failed) {
    return (
      <div className="text-center py-20">
        <p className="text-lg font-semibold">Couldn’t load your gym’s data</p>
        <p className="text-muted-foreground mt-1 mb-6">Check your internet and try again.</p>
        <Button onClick={load}>
          <RefreshCw /> Try again
        </Button>
      </div>
    );
  }

  const stats = data?.stats || {};
  // Already ordered by the server: plan ended, ending soon, then money owed.
  const due = data?.dueMembers || [];
  const dueCount = stats.dueMembersCount ?? due.length;
  const payments = data?.recentPayments || [];
  const isNewGym = (stats.totalMembers ?? 0) === 0;

  return (
    <div className="max-w-2xl mx-auto space-y-7">
      {/* Greeting */}
      <div>
        <p className="text-sm font-medium text-muted-foreground">{format(new Date(), 'EEEE, d MMMM')}</p>
        <h1 className="display-caps text-[1.9rem] mt-2">
          {greeting()}
          {firstName && (
            <>
              ,<br />
              <span className="tone-2">{firstName}</span>
            </>
          )}
        </h1>
      </div>

      {isNewGym ? (
        <section className="surface p-5 space-y-3">
          <div>
            <h2 className="section-title">Let’s set up your gym</h2>
            <p className="text-muted-foreground">Start here. It takes about a minute.</p>
          </div>
          <SetupStep n={1} icon={UserPlus} title="Add your first member" desc="Name, phone and their plan" onClick={() => navigate('/members/add')} />
          <SetupStep n={2} icon={QrCode} title="Print your check-in QR" desc="Stick it at the entrance" onClick={() => navigate('/attendance')} />
        </section>
      ) : (
        <>
          {/* Hero: the month's collection as a ring (collected vs still to collect) */}
          <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] p-5 sm:p-6 bg-[linear-gradient(160deg,hsl(0_0%_100%/0.06),hsl(0_0%_100%/0.015))]">
            <div className="pointer-events-none absolute -top-24 -right-16 w-72 h-72 rounded-full bg-primary-600/35 blur-3xl" />
            <Link to="/payments" className="relative flex items-center gap-5">
              <CollectionRing collected={Number(stats.monthRevenue) || 0} pending={Number(stats.toCollectTotal) || 0} />
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Collected in {format(new Date(), 'MMMM')}</p>
                <p className="display text-[2.15rem] sm:text-[2.6rem] tabular-nums mt-2 break-words">{formatINR(stats.monthRevenue)}</p>
                {stats.toCollectTotal > 0 && (
                  <p className="text-sm text-foreground/75 mt-2">
                    <span className="font-bold text-primary-300">{formatINR(stats.toCollectTotal)}</span> still to collect
                  </p>
                )}
              </div>
            </Link>

            <div className="relative grid grid-cols-3 gap-2 mt-6">
              <HeroStat to="/members" icon={Users} value={stats.activeMembers ?? 0} label="Members" />
              <HeroStat to="/attendance" icon={CalendarCheck} value={stats.todayAttendance ?? 0} label="Came today" />
              <HeroStat to="/due-members" icon={BellRing} value={dueCount} label="Fees due" highlight={dueCount > 0} />
            </div>
          </section>

          {/* Two everyday shortcuts */}
          <div className="grid grid-cols-2 gap-3">
            <Shortcut to="/members/add" icon={UserPlus} label="Add member" tone="primary" />
            <Shortcut to="/attendance" icon={QrCode} label="Check-in QR" tone="sky" />
          </div>

          {/* Who needs a renewal */}
          <section>
            <SectionHeader
              title="Fees due"
              subtitle={stats.toCollectTotal > 0 ? `${formatINR(stats.toCollectTotal)} to collect from ${dueCount} ${dueCount === 1 ? 'person' : 'people'}` : 'Plans ending this week, or money owed'}
              to={dueCount > 0 ? '/due-members' : null}
            />
            {due.length === 0 ? (
              <div className="surface p-8 text-center">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-success/10 text-success flex items-center justify-center">
                  <PartyPopper size={26} />
                </div>
                <p className="font-semibold text-lg mt-3">Everyone has paid</p>
                <p className="text-muted-foreground">No fees due this week.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {due.map((m) => (
                  <DueCard key={m.id} member={m} gymName={user?.gymName} />
                ))}
              </div>
            )}
          </section>

          {/* Money in */}
          {payments.length > 0 && (
            <section>
              <SectionHeader title="Money received" to="/payments" />
              <div className="surface divide-y divide-border/70 overflow-hidden">
                {payments.map((p) => (
                  <Link
                    key={p.id}
                    to={`/members/${p.member?.id}`}
                    className="flex items-center gap-3 px-4 py-3.5 active:bg-accent transition-colors"
                  >
                    <span className="w-10 h-10 rounded-full bg-success/10 text-success flex items-center justify-center shrink-0">
                      <ArrowDownLeft size={18} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold truncate">{p.member?.fullName}</p>
                      <p className="text-sm text-muted-foreground">
                        {format(new Date(p.paymentDate), 'd MMM')}
                        {p.paymentMethod ? ` · ${formatPaymentMethod(p.paymentMethod)}` : ''}
                      </p>
                    </div>
                    <p className={cn('font-bold tabular-nums', p.kind === 'refund' ? 'text-destructive' : 'text-success')}>
                      {p.kind === 'refund' ? '−' : '+'}
                      {formatINR(p.amount)}
                    </p>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};

const HeroStat = ({ to, icon: Icon, value, label, highlight }) => (
  <Link
    to={to}
    className={cn(
      'rounded-2xl px-3 py-3 bg-white/[0.07] ring-1 ring-inset ring-white/10 active:bg-white/15 transition-colors',
      highlight && 'bg-primary-500/20 ring-primary-400/30'
    )}
  >
    <Icon size={16} className={highlight ? 'text-primary-300' : 'text-white/50'} />
    <p className="display text-xl tabular-nums mt-2">{value}</p>
    <p className="text-xs text-white/60 mt-1">{label}</p>
  </Link>
);

// Share of this month's fees already in hand. The ring fills once on load.
const CollectionRing = ({ collected, pending }) => {
  const total = collected + pending;
  const share = total > 0 ? collected / total : collected > 0 ? 1 : 0;
  const r = 42;
  const len = 2 * Math.PI * r;
  return (
    <div className="relative w-[104px] h-[104px] shrink-0" role="img" aria-label={`${Math.round(share * 100)}% of this month's fees collected`}>
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
        <defs>
          <linearGradient id="ring-ember" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffb347" />
            <stop offset="1" stopColor="#e0312a" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={r} fill="none" stroke="hsl(0 0% 100% / 0.08)" strokeWidth="9" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="url(#ring-ember)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={len}
          strokeDashoffset={len * (1 - share)}
          className="ring-fill drop-shadow-[0_0_8px_rgba(255,90,54,0.55)]"
          style={{ '--ring-len': len }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center display text-lg tabular-nums">{Math.round(share * 100)}%</span>
    </div>
  );
};

const shortcutTones = {
  primary: 'bg-primary/10 text-primary',
  sky: 'bg-sky-400/15 text-sky-400'
};

const Shortcut = ({ to, icon: Icon, label, tone }) => (
  <Link to={to} className="surface flex items-center gap-3 p-3.5 active:scale-[0.98] transition-transform">
    <span className={cn('w-11 h-11 rounded-2xl flex items-center justify-center shrink-0', shortcutTones[tone])}>
      <Icon size={21} />
    </span>
    <span className="font-semibold leading-tight">{label}</span>
  </Link>
);

const SectionHeader = ({ title, subtitle, to }) => (
  <div className="flex items-end justify-between gap-3 mb-3">
    <div>
      <h2 className="section-title">{title}</h2>
      {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
    </div>
    {to && (
      <Link to={to} className="text-sm font-semibold text-primary flex items-center shrink-0">
        See all <ChevronRight size={16} />
      </Link>
    )}
  </div>
);

const SetupStep = ({ n, icon: Icon, title, desc, onClick }) => (
  <button
    onClick={onClick}
    className="w-full flex items-center gap-4 p-4 rounded-2xl bg-secondary text-left active:scale-[0.99] transition-transform"
  >
    <span className="relative flex items-center justify-center w-12 h-12 rounded-xl bg-card text-primary shrink-0">
      <Icon size={22} />
      <span className="absolute -top-1.5 -left-1.5 w-6 h-6 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
        {n}
      </span>
    </span>
    <span className="flex-1 min-w-0">
      <span className="block font-semibold">{title}</span>
      <span className="block text-sm text-muted-foreground">{desc}</span>
    </span>
    <ChevronRight size={20} className="text-muted-foreground shrink-0" />
  </button>
);

const HomeSkeleton = () => (
  <div className="max-w-2xl mx-auto space-y-7">
    <div className="space-y-2">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-8 w-56" />
    </div>
    <Skeleton className="h-48 rounded-3xl" />
    <div className="grid grid-cols-2 gap-3">
      <Skeleton className="h-[4.5rem] rounded-3xl" />
      <Skeleton className="h-[4.5rem] rounded-3xl" />
    </div>
    {[0, 1].map((i) => (
      <Skeleton key={i} className="h-36 rounded-3xl" />
    ))}
  </div>
);

export default Dashboard;
