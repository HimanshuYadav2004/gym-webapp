import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Download,
  PartyPopper,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Phone,
  MessageCircle
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { addMonths, eachDayOfInterval, endOfMonth, format, isSameMonth, isToday, isYesterday, startOfMonth } from 'date-fns';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatPaymentMethod } from '../utils/currency';
import { downloadCSV } from '../utils/csv';
import { callLink, whatsappLink } from '@/lib/contact';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import DueCard from '../components/DueCard';
import MemberAvatar from '../components/MemberAvatar';
import CollectionsChart from '../components/CollectionsChart';

// One "Money" screen with two tabs. /due-members opens "To collect",
// /payments opens "Received" — both old links keep working.
const Money = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const tab = pathname === '/payments' ? 'received' : 'collect';

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <h1 className="text-[1.65rem] font-bold tracking-tight">Money</h1>

      <div className="grid grid-cols-2 p-1 rounded-2xl bg-muted">
        {[
          { key: 'collect', label: 'To collect', to: '/due-members' },
          { key: 'received', label: 'Received', to: '/payments' }
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => navigate(t.to, { replace: true })}
            className={cn(
              'h-11 rounded-xl font-semibold transition-colors',
              tab === t.key ? 'bg-card shadow-sm text-foreground' : 'text-muted-foreground'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'collect' ? <ToCollect /> : <Received />}
    </div>
  );
};

/* ---------------- To collect ---------------- */

const WINDOWS = [
  { days: 7, label: 'Next 7 days' },
  { days: 30, label: 'Next 30 days' }
];

const GROUPS = [
  { reason: 'expired', title: 'Plan ended' },
  { reason: 'ending', title: 'Ending soon' },
  { reason: 'dues', title: 'Owes money' }
];

const ToCollect = () => {
  const { user } = useAuth();
  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = () => {
    setData(null);
    setFailed(false);
    axios
      .get('/api/dashboard/due-members', { params: { days } })
      .then((res) => setData(res.data))
      .catch(() => setFailed(true));
  };

  useEffect(load, [days]); // eslint-disable-line react-hooks/exhaustive-deps

  if (failed) return <LoadError onRetry={load} />;

  const due = data?.dueMembers || [];
  const total = due.reduce((s, m) => s + Number(m.toCollect || 0), 0);

  return (
    <div className="space-y-5">
      <div className="surface p-5">
        <p className="text-sm font-medium text-muted-foreground">To collect</p>
        {data ? (
          <>
            <p className="text-5xl font-bold tracking-tight tabular-nums mt-1">{formatINR(total)}</p>
            <p className="text-muted-foreground mt-1">
              from {due.length} {due.length === 1 ? 'person' : 'people'}
            </p>
          </>
        ) : (
          <Skeleton className="h-12 w-40 mt-2" />
        )}
      </div>

      <div className="flex gap-2">
        {WINDOWS.map((w) => (
          <button
            key={w.days}
            onClick={() => setDays(w.days)}
            className={cn(
              'h-10 px-4 rounded-full border text-sm font-semibold transition-colors',
              days === w.days ? 'bg-foreground text-background border-foreground' : 'bg-card active:bg-accent'
            )}
          >
            {w.label}
          </button>
        ))}
      </div>

      {!data ? (
        <ListSkeleton />
      ) : due.length === 0 ? (
        <div className="surface p-8 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-success/10 text-success flex items-center justify-center">
            <PartyPopper size={26} />
          </div>
          <p className="font-semibold text-lg mt-3">Nothing to collect</p>
          <p className="text-muted-foreground">Nobody owes money and no plan ends in this time.</p>
        </div>
      ) : (
        GROUPS.map((g) => {
          const members = due.filter((m) => m.reason === g.reason);
          if (members.length === 0) return null;
          const sum = members.reduce((s, m) => s + Number(m.toCollect || 0), 0);
          return (
            <section key={g.reason}>
              <div className="flex items-baseline justify-between mb-3 px-1">
                <h2 className="section-title">
                  {g.title} <span className="text-muted-foreground font-medium">· {members.length}</span>
                </h2>
                <span className="text-sm text-muted-foreground tabular-nums">{formatINR(sum)}</span>
              </div>
              <div className="space-y-3">
                {members.map((m) => (
                  <DueCard key={m.id} member={m} gymName={user?.gymName} />
                ))}
              </div>
            </section>
          );
        })
      )}

      {data?.lapsed?.length > 0 && <Lapsed members={data.lapsed} gymName={user?.gymName} after={data.settings?.lapsedAfterDays} />}
    </div>
  );
};

// Members whose plan ended long ago — likely stopped coming. Kept out of
// "to collect" so it stays actionable, but one tap away for win-back calls.
const Lapsed = ({ members, gymName, after }) => {
  const [open, setOpen] = useState(false);
  return (
    <section className="surface overflow-hidden">
      <button onClick={() => setOpen((v) => !v)} className="w-full flex items-center gap-3 p-4 text-left">
        <span className="flex-1">
          <span className="block font-semibold">Bring them back · {members.length}</span>
          <span className="block text-sm text-muted-foreground">Plan ended more than {after || 30} days ago</span>
        </span>
        <ChevronDown size={20} className={cn('text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="divide-y divide-border/70 border-t border-border/70">
          {members.map((m) => {
            const first = m.fullName.split(' ')[0];
            const wa = whatsappLink(
              m.phoneNumber,
              `Hi ${first}, we miss you at ${gymName || 'the gym'}! 💪 Come back this week — we’d love to see you again.`
            );
            const tel = callLink(m.phoneNumber);
            return (
              <div key={m.id} className="flex items-center gap-3 px-4 py-3">
                <Link to={`/members/${m.id}`} className="flex items-center gap-3 flex-1 min-w-0">
                  <MemberAvatar member={m} className="w-11 h-11" />
                  <span className="min-w-0">
                    <span className="block font-semibold truncate">{m.fullName}</span>
                    <span className="block text-sm text-muted-foreground">
                      Ended {-m.daysUntilExpiry} days ago
                      {m.balance > 0 && <span className="text-destructive"> · owes {formatINR(m.balance)}</span>}
                    </span>
                  </span>
                </Link>
                {tel && (
                  <Button variant="outline" size="icon" asChild>
                    <a href={tel} aria-label={`Call ${m.fullName}`}>
                      <Phone />
                    </a>
                  </Button>
                )}
                {wa && (
                  <Button variant="outline" size="icon" asChild>
                    <a href={wa} target="_blank" rel="noreferrer" aria-label={`WhatsApp ${m.fullName}`}>
                      <MessageCircle />
                    </a>
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

/* ---------------- Received ---------------- */

const dayHeading = (date) => {
  if (isToday(date)) return 'Today';
  if (isYesterday(date)) return 'Yesterday';
  return format(date, 'EEEE, d MMM');
};

const signed = (p) => (p.kind === 'refund' ? -1 : 1) * Number(p.amount);

const Received = () => {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [payments, setPayments] = useState(null);
  const [failed, setFailed] = useState(false);

  const load = () => {
    setPayments(null);
    setFailed(false);
    axios
      .get('/api/payments/all', {
        params: {
          startDate: format(month, 'yyyy-MM-dd'),
          endDate: `${format(endOfMonth(month), 'yyyy-MM-dd')}T23:59:59`
        }
      })
      .then((res) => setPayments(res.data.payments))
      .catch(() => setFailed(true));
  };

  useEffect(load, [month]); // eslint-disable-line react-hooks/exhaustive-deps

  const isCurrentMonth = isSameMonth(month, new Date());
  const total = (payments || []).reduce((s, p) => s + signed(p), 0);

  // Daily net totals for the chart — up to today for the current month.
  const chartDays = useMemo(() => {
    if (!payments) return [];
    const last = isCurrentMonth ? new Date() : endOfMonth(month);
    const byDay = {};
    payments.forEach((p) => {
      const key = format(new Date(p.paymentDate), 'yyyy-MM-dd');
      byDay[key] = (byDay[key] || 0) + signed(p);
    });
    return eachDayOfInterval({ start: month, end: last }).map((d) => ({
      date: d,
      amount: Math.max(byDay[format(d, 'yyyy-MM-dd')] || 0, 0)
    }));
  }, [payments, month, isCurrentMonth]);

  // Group by day, newest first, with each day's cash / UPI / card split for closing.
  const groups = useMemo(() => {
    if (!payments) return [];
    const map = new Map();
    payments.forEach((p) => {
      const key = format(new Date(p.paymentDate), 'yyyy-MM-dd');
      if (!map.has(key)) map.set(key, { date: new Date(p.paymentDate), items: [], total: 0, byMethod: {}, refunds: 0 });
      const g = map.get(key);
      g.items.push(p);
      g.total += signed(p);
      if (p.kind === 'refund') g.refunds += Number(p.amount);
      else g.byMethod[p.paymentMethod] = (g.byMethod[p.paymentMethod] || 0) + Number(p.amount);
    });
    return [...map.values()];
  }, [payments]);

  const handleExport = () => {
    downloadCSV(
      `payments-${format(month, 'yyyy-MM')}.csv`,
      ['Date', 'Member', 'Membership ID', 'Type', 'Paid by', 'Amount', 'Note'],
      payments.map((p) => [
        format(new Date(p.paymentDate), 'yyyy-MM-dd'),
        p.member.fullName,
        p.member.membershipId,
        p.kind === 'refund' ? 'Refund' : 'Payment',
        formatPaymentMethod(p.paymentMethod),
        signed(p),
        p.remarks || ''
      ])
    );
    toast.success('Payments downloaded');
  };

  if (failed) return <LoadError onRetry={load} />;

  return (
    <div className="space-y-5">
      {/* Month switcher */}
      <div className="flex items-center justify-between">
        <Button variant="ghost" size="icon" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="Previous month">
          <ChevronLeft />
        </Button>
        <p className="font-semibold text-lg">{format(month, 'MMMM yyyy')}</p>
        <Button variant="ghost" size="icon" onClick={() => setMonth((m) => addMonths(m, 1))} disabled={isCurrentMonth} aria-label="Next month">
          <ChevronRight />
        </Button>
      </div>

      <div className="surface p-5 space-y-5">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            {isCurrentMonth ? 'Collected this month' : `Collected in ${format(month, 'MMMM')}`}
          </p>
          {payments ? (
            <p className="text-5xl font-bold tracking-tight tabular-nums mt-1">{formatINR(total)}</p>
          ) : (
            <Skeleton className="h-12 w-40 mt-2" />
          )}
        </div>
        {payments && payments.length > 0 && <CollectionsChart days={chartDays} />}
      </div>

      {!payments ? (
        <ListSkeleton />
      ) : payments.length === 0 ? (
        <div className="surface p-8 text-center text-muted-foreground">No payments in {format(month, 'MMMM')}.</div>
      ) : (
        <>
          {groups.map((g) => (
            <section key={g.date.toISOString()}>
              <div className="flex items-baseline justify-between mb-1 px-1">
                <h2 className="font-semibold">{dayHeading(g.date)}</h2>
                <span className="text-sm font-semibold tabular-nums">{formatINR(g.total)}</span>
              </div>
              {/* Closing split: what should be in the drawer vs. the bank */}
              <p className="text-xs text-muted-foreground mb-2 px-1">
                {Object.entries(g.byMethod)
                  .map(([m, v]) => `${formatPaymentMethod(m)} ${formatINR(v)}`)
                  .join(' · ')}
                {g.refunds > 0 && <span className="text-destructive"> · Refunds −{formatINR(g.refunds)}</span>}
              </p>
              <div className="surface divide-y divide-border/70 overflow-hidden">
                {g.items.map((p) => {
                  const refund = p.kind === 'refund';
                  return (
                    <Link
                      key={p.id}
                      to={`/members/${p.member.id}`}
                      className="flex items-center gap-3 px-4 py-3.5 active:bg-accent transition-colors"
                    >
                      <span
                        className={cn(
                          'w-10 h-10 rounded-full flex items-center justify-center shrink-0',
                          refund ? 'bg-destructive/10 text-destructive' : 'bg-success/10 text-success'
                        )}
                      >
                        {refund ? <ArrowUpRight size={18} /> : <ArrowDownLeft size={18} />}
                      </span>
                      <span className="flex-1 min-w-0">
                        <span className="block font-semibold truncate">{p.member.fullName}</span>
                        <span className="block text-sm text-muted-foreground truncate">
                          {refund ? 'Refund · ' : ''}
                          {formatPaymentMethod(p.paymentMethod)}
                          {p.remarks && !refund ? ` · ${p.remarks}` : ''}
                        </span>
                      </span>
                      <span className={cn('font-bold tabular-nums', refund && 'text-destructive')}>
                        {refund ? '−' : ''}
                        {formatINR(p.amount)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
          <Button variant="ghost" className="w-full text-muted-foreground" onClick={handleExport}>
            <Download /> Download {format(month, 'MMMM')} as a spreadsheet
          </Button>
        </>
      )}
    </div>
  );
};

/* ---------------- shared bits ---------------- */

const LoadError = ({ onRetry }) => (
  <div className="text-center py-16">
    <p className="text-lg font-semibold">Couldn’t load this</p>
    <p className="text-muted-foreground mt-1 mb-6">Check your internet and try again.</p>
    <Button onClick={onRetry}>
      <RefreshCw /> Try again
    </Button>
  </div>
);

const ListSkeleton = () => (
  <div className="space-y-3">
    {[0, 1, 2].map((i) => (
      <Skeleton key={i} className="h-28 rounded-3xl" />
    ))}
  </div>
);

export default Money;
