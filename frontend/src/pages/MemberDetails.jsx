import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  MoreHorizontal,
  Phone,
  MessageCircle,
  MapPin,
  RefreshCw,
  IndianRupee,
  Pencil,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarCheck,
  ChevronDown,
  Plus,
  HandCoins,
  Undo2,
  PauseCircle,
  Receipt,
  BadgePercent
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatPaymentMethod } from '../utils/currency';
import { formatPhoneDisplay } from '../utils/phone';
import { getMemberStatus, getMoneyStatus, currentPlan, isPaused } from '@/lib/memberStatus';
import { setGymSettingsCache } from '@/lib/useGymSettings';
import { callLink, whatsappLink, reminderMessage } from '@/lib/contact';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import MemberAvatar from '../components/MemberAvatar';
import ActionSheet from '../components/ActionSheet';
import { durationLabel } from '../components/PlanPicker';
import {
  RenewSheet,
  CollectSheet,
  EditMemberSheet,
  EditPaymentSheet,
  EditPlanSheet,
  EditVisitSheet,
  ReceiptSheet,
  AddChargeSheet,
  WaiveSheet,
  RefundSheet,
  PauseSheet,
  chargeLabel
} from '../components/MemberSheets';

const statusPanel = {
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  danger: 'bg-destructive/10 text-destructive',
  neutral: 'bg-muted text-muted-foreground'
};

const MemberDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [member, setMember] = useState(null);
  const [account, setAccount] = useState({ balance: 0 });
  const [totalVisits, setTotalVisits] = useState(null);
  const [loading, setLoading] = useState(true);

  // 'renew' | 'collect' | 'edit' | 'more' | 'charge' | 'waive' | 'refund' | 'pause'
  const [sheet, setSheet] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [editingPayment, setEditingPayment] = useState(null);
  const [editingPlan, setEditingPlan] = useState(null);
  const [editingVisit, setEditingVisit] = useState(null);

  const load = async () => {
    try {
      const res = await axios.get(`/api/members/${id}`);
      setMember(res.data.member);
      setAccount(res.data.account || { balance: 0 });
      if (res.data.settings) setGymSettingsCache(res.data.settings);
    } catch {
      toast.error('Could not open this member');
      navigate('/members');
    } finally {
      setLoading(false);
    }
    // The detail response caps visits at 10 — fetch the real total separately.
    axios
      .get(`/api/attendance/${id}`)
      .then((res) => setTotalVisits(res.data.attendance.length))
      .catch(() => {});
  };

  useEffect(() => {
    setLoading(true);
    load();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Home's "Renew" lands here with ?renew=1 and "Collect" with ?collect=1.
  useEffect(() => {
    if (!member) return;
    if (searchParams.get('renew')) setSheet('renew');
    else if (searchParams.get('collect')) setSheet('collect');
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  }, [member]); // eslint-disable-line react-hooks/exhaustive-deps

  const deleteMember = async () => {
    if (!window.confirm(`Delete ${member.fullName}? This removes their plans, payments and visits forever.`)) return;
    try {
      await axios.delete(`/api/members/${id}`);
      toast.success('Member deleted');
      navigate('/members');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not delete the member');
    }
  };

  const deleteCharge = async (charge) => {
    if (!window.confirm(`Remove “${chargeLabel(charge.kind, charge.amount)}” (${formatINR(Math.abs(charge.amount))})?`)) return;
    try {
      await axios.delete(`/api/charges/${charge.id}`);
      toast.success('Removed');
      load();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not remove it');
    }
  };

  if (loading || !member) return <MemberSkeleton />;

  const plan = currentPlan(member);
  const status = getMemberStatus(member, plan);
  const balance = Number(account.balance) || 0;
  const money = getMoneyStatus(balance);
  const owes = balance > 0;

  // Which buttons make sense right now (see the plan × money table).
  const planNeedsRenewal = ['expired', 'due', 'noplan', 'inactive'].includes(status.key);
  const primary = planNeedsRenewal ? 'renew' : owes ? 'collect' : null;
  const showCollect = owes && status.key !== 'expired' && status.key !== 'noplan' && status.key !== 'inactive';

  const tel = callLink(member.phoneNumber);
  const remindAmount = planNeedsRenewal ? Math.max(Number(plan?.planAmount || 0) + balance, 0) : balance;
  const wa = whatsappLink(
    member.phoneNumber,
    planNeedsRenewal || owes
      ? reminderMessage({
          memberName: member.fullName,
          gymName: user?.gymName,
          statusDetail: status.detail,
          amount: remindAmount,
          duesOnly: !planNeedsRenewal
        })
      : undefined
  );

  const closeSheet = (open) => !open && setSheet(null);
  const afterMoney = (r) => {
    load();
    if (r?.paid > 0) setReceipt(r);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Top bar */}
      <div className="flex items-center justify-between -mx-2">
        <Button variant="ghost" onClick={() => navigate('/members')} className="px-2 text-muted-foreground">
          <ArrowLeft /> Members
        </Button>
        <Button variant="ghost" size="icon" onClick={() => setSheet('more')} aria-label="More options">
          <MoreHorizontal />
        </Button>
      </div>

      {/* Who */}
      <section className="flex items-center gap-4">
        <MemberAvatar member={member} className="w-20 h-20 text-2xl" />
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight break-words">{member.fullName}</h1>
          {member.phoneNumber && <p className="text-muted-foreground">{formatPhoneDisplay(member.phoneNumber)}</p>}
          {member.address && (
            <p className="flex items-start gap-1 text-foreground/80 mt-0.5">
              <MapPin size={15} className="mt-[3px] shrink-0 text-muted-foreground" />
              <span className="break-words">{member.address}</span>
            </p>
          )}
        </div>
      </section>

      {/* Plan + money at a glance */}
      <section className="surface overflow-hidden">
        <div className={cn('px-5 py-4', statusPanel[status.tone])}>
          <p className="text-sm font-semibold opacity-80">{status.label}</p>
          <p className="text-xl font-bold">{status.detail}</p>
        </div>
        {plan ? (
          <div className="px-5 py-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold truncate">{plan.planName}</p>
              <p className="text-sm text-muted-foreground">
                {format(new Date(plan.startDate), 'd MMM')} – {format(new Date(plan.endDate), 'd MMM yyyy')} · {durationLabel(plan.planDuration)}
                {plan.pausedDays > 0 && ` · +${plan.pausedDays}d paused`}
              </p>
            </div>
            <p className="text-lg font-bold tabular-nums shrink-0">{formatINR(plan.planAmount)}</p>
          </div>
        ) : (
          <p className="px-5 py-4 text-muted-foreground">No plan yet.</p>
        )}
        <div
          className={cn(
            'px-5 py-3.5 border-t border-border/70 flex items-center justify-between gap-3',
            money.key === 'owes' && 'bg-destructive/5',
            money.key === 'advance' && 'bg-success/5'
          )}
        >
          <span className="text-muted-foreground">Account</span>
          <span
            className={cn(
              'font-bold',
              money.key === 'owes' && 'text-destructive',
              money.key === 'advance' && 'text-success',
              money.key === 'clear' && 'text-muted-foreground'
            )}
          >
            {money.label}
          </span>
        </div>
      </section>

      {/* Actions — only what makes sense right now */}
      <section className="space-y-3">
        {primary === 'renew' && (
          <Button size="lg" className="w-full" onClick={() => setSheet('renew')}>
            <RefreshCw /> {status.key === 'noplan' ? 'Give a plan' : 'Renew plan'}
            {owes && ` · ${formatINR(remindAmount)}`}
          </Button>
        )}
        {showCollect && (
          <Button size="lg" variant={primary === 'collect' ? 'default' : 'secondary'} className="w-full" onClick={() => setSheet('collect')}>
            <IndianRupee /> Collect {formatINR(balance)}
          </Button>
        )}
        <div className="grid grid-cols-2 gap-3">
          <ActionLink href={tel} icon={Phone} label="Call" />
          <ActionLink href={wa} icon={MessageCircle} label={planNeedsRenewal || owes ? 'Remind' : 'WhatsApp'} external />
        </div>
        {!planNeedsRenewal && (
          <Button variant="ghost" className="w-full text-muted-foreground" onClick={() => setSheet('renew')}>
            <RefreshCw /> Renew early
          </Button>
        )}
      </section>

      <AccountHistory
        member={member}
        onPayment={setEditingPayment}
        onPlan={setEditingPlan}
        onCharge={deleteCharge}
      />

      <VisitsSection memberId={id} member={member} totalVisits={totalVisits} onEdit={setEditingVisit} />

      <p className="text-center text-sm text-muted-foreground pb-2">
        Joined {format(new Date(member.joiningDate), 'd MMMM yyyy')} · ID {member.membershipId}
      </p>

      {/* Sheets */}
      <RenewSheet open={sheet === 'renew'} onOpenChange={closeSheet} member={member} balance={balance} onDone={afterMoney} />
      <CollectSheet open={sheet === 'collect'} onOpenChange={closeSheet} member={member} balance={balance} onDone={afterMoney} />
      <EditMemberSheet open={sheet === 'edit'} onOpenChange={closeSheet} member={member} onDone={load} />
      <AddChargeSheet open={sheet === 'charge'} onOpenChange={closeSheet} member={member} onDone={load} />
      <WaiveSheet open={sheet === 'waive'} onOpenChange={closeSheet} member={member} balance={balance} onDone={load} />
      <RefundSheet open={sheet === 'refund'} onOpenChange={closeSheet} member={member} balance={balance} onDone={load} />
      <PauseSheet open={sheet === 'pause'} onOpenChange={closeSheet} plan={plan} onDone={load} />
      <EditPaymentSheet payment={editingPayment} onOpenChange={(o) => !o && setEditingPayment(null)} onDone={load} />
      <EditPlanSheet membership={editingPlan} onOpenChange={(o) => !o && setEditingPlan(null)} onDone={load} />
      <EditVisitSheet visit={editingVisit} onOpenChange={(o) => !o && setEditingVisit(null)} onDone={load} />
      <ReceiptSheet receipt={receipt} onOpenChange={(o) => !o && setReceipt(null)} member={member} gymName={user?.gymName} />

      <ActionSheet open={sheet === 'more'} onOpenChange={closeSheet} title={member.fullName}>
        <div className="space-y-2">
          <MenuRow icon={Plus} label="Add a charge" hint="PT, locker, products, old dues" onClick={() => setSheet('charge')} />
          {owes && <MenuRow icon={BadgePercent} label="Forgive dues" hint="Discount or round-off" onClick={() => setSheet('waive')} />}
          <MenuRow icon={Undo2} label="Give money back" hint="Refund advance or unused fees" onClick={() => setSheet('refund')} />
          {plan && (status.key === 'active' || status.key === 'due' || status.key === 'paused') && (
            <MenuRow
              icon={PauseCircle}
              label={isPaused(plan) || (plan.pausedUntil && new Date(plan.pausedUntil) > new Date()) ? 'Plan is paused' : 'Pause plan'}
              hint="For travel or injury. Moves the end date later."
              onClick={() => setSheet('pause')}
            />
          )}
          <MenuRow icon={Pencil} label="Edit details" onClick={() => setSheet('edit')} />
          <MenuRow icon={Trash2} label="Delete member" danger onClick={deleteMember} />
        </div>
      </ActionSheet>
    </div>
  );
};

const ActionLink = ({ href, icon: Icon, label, external }) =>
  href ? (
    <Button size="lg" variant="outline" asChild>
      <a href={href} {...(external && { target: '_blank', rel: 'noreferrer' })}>
        <Icon /> {label}
      </a>
    </Button>
  ) : (
    <Button size="lg" variant="outline" disabled>
      <Icon /> {label}
    </Button>
  );

const MenuRow = ({ icon: Icon, label, hint, onClick, danger }) => (
  <button
    onClick={onClick}
    className={cn(
      'w-full flex items-center gap-4 p-4 rounded-2xl text-left transition-colors',
      danger ? 'text-destructive active:bg-destructive/10' : 'bg-secondary active:bg-accent'
    )}
  >
    <Icon size={20} className="shrink-0" />
    <span>
      <span className="block font-semibold">{label}</span>
      {hint && <span className="block text-sm text-muted-foreground">{hint}</span>}
    </span>
  </button>
);

const EmptyRow = ({ text }) => <div className="surface px-4 py-6 text-center text-muted-foreground">{text}</div>;

// Plans, charges, payments, refunds and waivers in one list, newest first.
const AccountHistory = ({ member, onPayment, onPlan, onCharge }) => {
  const [showAll, setShowAll] = useState(false);
  const since = member.ledgerStartAt ? new Date(member.ledgerStartAt) : null;

  const items = [
    ...(member.memberships || []).map((m) => ({ type: 'plan', date: new Date(m.createdAt), record: m })),
    ...(member.charges || []).map((c) => ({ type: 'charge', date: new Date(c.date), record: c })),
    ...(member.payments || []).map((p) => ({ type: 'payment', date: new Date(p.paymentDate), record: p }))
  ].sort((a, b) => b.date - a.date);

  const visible = showAll ? items : items.slice(0, 8);

  return (
    <section>
      <h2 className="section-title mb-3">Money &amp; plans</h2>
      {items.length === 0 ? (
        <EmptyRow text="Nothing yet" />
      ) : (
        <div className="surface divide-y divide-border/70 overflow-hidden">
          {visible.map(({ type, date, record }) => {
            const old = since && new Date(record.createdAt) < since;
            if (type === 'payment') {
              const refund = record.kind === 'refund';
              return (
                <Row
                  key={`p-${record.id}`}
                  onClick={() => onPayment(record)}
                  icon={refund ? ArrowUpRight : ArrowDownLeft}
                  iconClass={refund ? 'bg-destructive/10 text-destructive' : 'bg-success/10 text-success'}
                  title={refund ? 'Refunded' : 'Paid'}
                  sub={`${format(date, 'd MMM yyyy')} · ${formatPaymentMethod(record.paymentMethod)}${record.remarks ? ` · ${record.remarks}` : ''}`}
                  amount={`${refund ? '−' : '+'}${formatINR(record.amount)}`}
                  amountClass={refund ? 'text-destructive' : 'text-success'}
                  old={old}
                />
              );
            }
            if (type === 'plan') {
              return (
                <Row
                  key={`m-${record.id}`}
                  onClick={() => onPlan(record)}
                  icon={Receipt}
                  iconClass="bg-muted text-muted-foreground"
                  title={`${record.planName} plan${record.status === 'cancelled' ? ' (cancelled)' : ''}`}
                  sub={`${format(new Date(record.startDate), 'd MMM')} – ${format(new Date(record.endDate), 'd MMM yyyy')}`}
                  amount={formatINR(record.planAmount)}
                  old={old}
                />
              );
            }
            // Waivers and opening advances lower what they owe (negative amounts).
            const waiver = Number(record.amount) < 0;
            return (
              <Row
                key={`c-${record.id}`}
                onClick={() => onCharge(record)}
                icon={waiver ? BadgePercent : HandCoins}
                iconClass={waiver ? 'bg-success/10 text-success' : 'bg-warning/10 text-warning'}
                title={chargeLabel(record.kind, record.amount)}
                sub={`${format(date, 'd MMM yyyy')}${record.description ? ` · ${record.description}` : ''}`}
                amount={waiver ? `−${formatINR(Math.abs(record.amount))}` : formatINR(record.amount)}
                amountClass={waiver ? 'text-success' : undefined}
                old={old}
              />
            );
          })}
          {items.length > 8 && (
            <button onClick={() => setShowAll((v) => !v)} className="w-full py-3 text-sm font-semibold text-primary active:bg-accent">
              {showAll ? 'Show less' : `Show all ${items.length}`}
            </button>
          )}
        </div>
      )}
      {since && items.some(({ record }) => new Date(record.createdAt) < since) && (
        <p className="text-sm text-muted-foreground mt-2 px-1">Faded entries are from before {format(since, 'd MMM yyyy')} and don’t count towards the balance.</p>
      )}
    </section>
  );
};

const Row = ({ onClick, icon: Icon, iconClass, title, sub, amount, amountClass, old }) => (
  <button onClick={onClick} className={cn('w-full flex items-center gap-3 px-4 py-3.5 text-left active:bg-accent transition-colors', old && 'opacity-50')}>
    <span className={cn('w-10 h-10 rounded-full flex items-center justify-center shrink-0', iconClass)}>
      <Icon size={18} />
    </span>
    <span className="flex-1 min-w-0">
      <span className="block font-semibold truncate">{title}</span>
      <span className="block text-sm text-muted-foreground truncate">{sub}</span>
    </span>
    <span className={cn('font-bold tabular-nums shrink-0', amountClass)}>{amount}</span>
  </button>
);

// Recent visits, the all-time total, and an optional "between these dates" count.
const VisitsSection = ({ memberId, member, totalVisits, onEdit }) => {
  const [showRange, setShowRange] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [range, setRange] = useState(null);
  const [checking, setChecking] = useState(false);

  // Edits/deletes refetch the member; drop a stale range result with them.
  useEffect(() => {
    setRange(null);
  }, [member]);

  const check = async () => {
    if (!from || !to) return;
    setChecking(true);
    try {
      const res = await axios.get(`/api/attendance/${memberId}`, { params: { startDate: from, endDate: `${to}T23:59:59` } });
      setRange(res.data.attendance);
    } catch {
      toast.error('Could not count visits');
    } finally {
      setChecking(false);
    }
  };

  const list = range ?? member.attendance ?? [];

  return (
    <section>
      <div className="flex items-end justify-between mb-3">
        <h2 className="section-title">Visits</h2>
        <p className="text-sm text-muted-foreground">
          <span className="font-bold text-foreground">{totalVisits ?? member.attendance?.length ?? 0}</span> in total
        </p>
      </div>

      <button onClick={() => setShowRange((v) => !v)} className="flex items-center gap-1.5 text-sm font-semibold text-primary mb-3">
        <ChevronDown size={16} className={cn('transition-transform', showRange && 'rotate-180')} />
        Count visits between dates
      </button>

      {showRange && (
        <div className="surface p-4 mb-3 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
          </div>
          <div className="flex gap-2">
            <Button className="flex-1" variant="secondary" disabled={!from || !to || checking} onClick={check}>
              {checking ? 'Counting…' : 'Count'}
            </Button>
            {range && (
              <Button variant="ghost" onClick={() => setRange(null)}>
                Clear
              </Button>
            )}
          </div>
          {range && (
            <p className="font-semibold">
              {range.length} visit{range.length === 1 ? '' : 's'} from {format(new Date(from), 'd MMM')} to {format(new Date(to), 'd MMM yyyy')}
            </p>
          )}
        </div>
      )}

      {list.length === 0 ? (
        <EmptyRow text={range ? 'No visits in those dates' : 'No visits yet'} />
      ) : (
        <div className="surface divide-y divide-border/70 overflow-hidden">
          {list.map((v) => (
            <button
              key={v.id}
              onClick={() => onEdit(v)}
              className="w-full flex items-center gap-3 px-4 py-3.5 text-left active:bg-accent transition-colors"
            >
              <span className="w-10 h-10 rounded-full bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
                <CalendarCheck size={18} />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold">{format(new Date(v.checkInTime), 'EEE, d MMM yyyy')}</span>
                <span className="block text-sm text-muted-foreground">
                  {format(new Date(v.checkInTime), 'h:mm a')}
                  {v.checkOutTime ? ` – ${format(new Date(v.checkOutTime), 'h:mm a')}` : ' · still in gym'}
                </span>
              </span>
              <Pencil size={16} className="text-muted-foreground shrink-0" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
};

const MemberSkeleton = () => (
  <div className="max-w-2xl mx-auto space-y-6">
    <Skeleton className="h-9 w-28" />
    <div className="flex items-center gap-4">
      <Skeleton className="w-20 h-20 rounded-full" />
      <div className="space-y-2 flex-1">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-36" />
      </div>
    </div>
    <Skeleton className="h-44 rounded-3xl" />
    <Skeleton className="h-14 rounded-2xl" />
    <Skeleton className="h-40 rounded-3xl" />
  </div>
);

export default MemberDetails;
