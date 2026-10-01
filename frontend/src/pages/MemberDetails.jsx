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
  ChevronRight,
  ArrowDownLeft,
  CalendarCheck,
  ChevronDown
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { useAuth } from '../context/AuthContext';
import { formatINR, formatPaymentMethod } from '../utils/currency';
import { formatPhoneDisplay } from '../utils/phone';
import { getMemberStatus, getBalance } from '@/lib/memberStatus';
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
  EditVisitSheet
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
  const [totalVisits, setTotalVisits] = useState(null);
  const [loading, setLoading] = useState(true);

  const [sheet, setSheet] = useState(null); // 'renew' | 'collect' | 'edit' | 'more'
  const [editingPayment, setEditingPayment] = useState(null);
  const [editingPlan, setEditingPlan] = useState(null);
  const [editingVisit, setEditingVisit] = useState(null);
  const [showAllPayments, setShowAllPayments] = useState(false);

  const load = async () => {
    try {
      const res = await axios.get(`/api/members/${id}`);
      setMember(res.data.member);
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

  // Home's "Renew" button lands here with ?renew=1 — open the sheet straight away.
  useEffect(() => {
    if (member && searchParams.get('renew')) {
      setSheet('renew');
      setSearchParams({}, { replace: true });
    }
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

  if (loading || !member) return <MemberSkeleton />;

  const status = getMemberStatus(member);
  const plan = member.memberships?.[0];
  const balance = getBalance(member);
  const tel = callLink(member.phoneNumber);
  const wa = whatsappLink(
    member.phoneNumber,
    status.key === 'due' || status.key === 'expired'
      ? reminderMessage({ memberName: member.fullName, gymName: user?.gymName, statusDetail: status.detail, amount: plan?.planAmount })
      : undefined
  );
  const payments = member.payments || [];
  const visiblePayments = showAllPayments ? payments : payments.slice(0, 5);
  const closeSheet = (open) => !open && setSheet(null);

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

      {/* Plan status */}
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
              </p>
            </div>
            <p className="text-lg font-bold tabular-nums shrink-0">{formatINR(plan.planAmount)}</p>
          </div>
        ) : (
          <p className="px-5 py-4 text-muted-foreground">Tap Renew to give them a plan.</p>
        )}
        {balance > 0 && (
          <button
            onClick={() => setSheet('collect')}
            className="w-full flex items-center justify-between gap-3 px-5 py-3.5 border-t border-border/70 bg-destructive/5 text-left"
          >
            <span>
              <span className="block font-bold text-destructive">{formatINR(balance)} still to pay</span>
              <span className="block text-sm text-muted-foreground">Tap to collect it</span>
            </span>
            <ChevronRight size={20} className="text-muted-foreground" />
          </button>
        )}
      </section>

      {/* Main actions */}
      <section className="grid grid-cols-2 gap-3">
        <Button size="lg" onClick={() => setSheet('renew')} className="col-span-2">
          <RefreshCw /> Renew plan
        </Button>
        <Button size="lg" variant="secondary" onClick={() => setSheet('collect')} className="col-span-2">
          <IndianRupee /> Collect money
        </Button>
        <ActionLink href={tel} icon={Phone} label="Call" />
        <ActionLink href={wa} icon={MessageCircle} label="WhatsApp" external />
      </section>

      {/* Payments */}
      <section>
        <h2 className="section-title mb-3">Payments</h2>
        {payments.length === 0 ? (
          <EmptyRow text="No payments yet" />
        ) : (
          <div className="surface divide-y divide-border/70 overflow-hidden">
            {visiblePayments.map((p) => (
              <button
                key={p.id}
                onClick={() => setEditingPayment(p)}
                className="w-full flex items-center gap-3 px-4 py-3.5 text-left active:bg-accent transition-colors"
              >
                <span className="w-10 h-10 rounded-full bg-success/10 text-success flex items-center justify-center shrink-0">
                  <ArrowDownLeft size={18} />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold">{format(new Date(p.paymentDate), 'd MMM yyyy')}</span>
                  <span className="block text-sm text-muted-foreground truncate">
                    {formatPaymentMethod(p.paymentMethod)}
                    {p.remarks ? ` · ${p.remarks}` : ''}
                  </span>
                </span>
                <span className="font-bold tabular-nums">{formatINR(p.amount)}</span>
              </button>
            ))}
            {payments.length > 5 && (
              <button
                onClick={() => setShowAllPayments((v) => !v)}
                className="w-full py-3 text-sm font-semibold text-primary active:bg-accent"
              >
                {showAllPayments ? 'Show less' : `Show all ${payments.length} payments`}
              </button>
            )}
          </div>
        )}
      </section>

      {/* Plan history */}
      {member.memberships?.length > 0 && (
        <section>
          <h2 className="section-title mb-3">Plan history</h2>
          <div className="surface divide-y divide-border/70 overflow-hidden">
            {member.memberships.map((m, i) => (
              <button
                key={m.id}
                onClick={() => setEditingPlan(m)}
                className="w-full flex items-center gap-3 px-4 py-3.5 text-left active:bg-accent transition-colors"
              >
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="font-semibold truncate">{m.planName}</span>
                    {i === 0 && <Badge variant="neutral">Current</Badge>}
                  </span>
                  <span className="block text-sm text-muted-foreground">
                    {format(new Date(m.startDate), 'd MMM yyyy')} – {format(new Date(m.endDate), 'd MMM yyyy')}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">{formatINR(m.planAmount)}</span>
                <Pencil size={16} className="text-muted-foreground shrink-0" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Visits */}
      <VisitsSection memberId={id} member={member} totalVisits={totalVisits} onEdit={setEditingVisit} />

      <p className="text-center text-sm text-muted-foreground pb-2">
        Joined {format(new Date(member.joiningDate), 'd MMMM yyyy')} · ID {member.membershipId}
      </p>

      {/* Sheets */}
      <RenewSheet open={sheet === 'renew'} onOpenChange={closeSheet} member={member} onDone={load} />
      <CollectSheet open={sheet === 'collect'} onOpenChange={closeSheet} member={member} balance={balance} onDone={load} />
      <EditMemberSheet open={sheet === 'edit'} onOpenChange={closeSheet} member={member} onDone={load} />
      <EditPaymentSheet payment={editingPayment} onOpenChange={(o) => !o && setEditingPayment(null)} onDone={load} />
      <EditPlanSheet membership={editingPlan} onOpenChange={(o) => !o && setEditingPlan(null)} onDone={load} />
      <EditVisitSheet visit={editingVisit} onOpenChange={(o) => !o && setEditingVisit(null)} onDone={load} />

      <ActionSheet open={sheet === 'more'} onOpenChange={closeSheet} title={member.fullName}>
        <div className="space-y-2">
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

const MenuRow = ({ icon: Icon, label, onClick, danger }) => (
  <button
    onClick={onClick}
    className={cn(
      'w-full flex items-center gap-4 p-4 rounded-2xl text-left font-semibold transition-colors',
      danger ? 'text-destructive active:bg-destructive/10' : 'bg-secondary active:bg-accent'
    )}
  >
    <Icon size={20} />
    {label}
  </button>
);

const EmptyRow = ({ text }) => <div className="surface px-4 py-6 text-center text-muted-foreground">{text}</div>;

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

      <button
        onClick={() => setShowRange((v) => !v)}
        className="flex items-center gap-1.5 text-sm font-semibold text-primary mb-3"
      >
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
    <Skeleton className="h-36 rounded-3xl" />
    <Skeleton className="h-14 rounded-2xl" />
    <Skeleton className="h-40 rounded-3xl" />
  </div>
);

export default MemberDetails;
