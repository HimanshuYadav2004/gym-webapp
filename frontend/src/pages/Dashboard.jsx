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
        <h1 className="text-[1.65rem] font-bold tracking-tight mt-0.5">
          {greeting()}
          {firstName && `, ${firstName}`}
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
          {/* Hero: this month's money + three quick numbers */}
          <section className="relative overflow-hidden rounded-3xl bg-ink-950 text-white p-5 sm:p-6 shadow-lg shadow-ink-950/10">
            <div className="pointer-events-none absolute -top-16 -right-10 w-56 h-56 rounded-full bg-primary-600/40 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -left-10 w-48 h-48 rounded-full bg-primary-500/10 blur-3xl" />

            <Link to="/payments" className="relative block">
              <p className="text-sm font-medium text-white/60">Collected in {format(new Date(), 'MMMM')}</p>
              <p className="text-[2.5rem] leading-none font-bold tracking-tight tabular-nums mt-2">
                {formatINR(stats.monthRevenue)}
              </p>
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
    <p className="text-xl font-bold tabular-nums mt-1.5 leading-none">{value}</p>
    <p className="text-xs text-white/60 mt-1">{label}</p>
  </Link>
);

const shortcutTones = {
  primary: 'bg-primary/10 text-primary',
  sky: 'bg-sky-500/10 text-sky-600'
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
