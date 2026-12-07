import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Search, X, Phone, MapPin, UserPlus, Download, RefreshCw, SearchX } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { downloadCSV } from '../utils/csv';
import { digitsOnly } from '../utils/phone';
import { formatINR } from '../utils/currency';
import { getMemberStatus } from '@/lib/memberStatus';
import { callLink } from '@/lib/contact';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import MemberAvatar from '../components/MemberAvatar';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'owes', label: 'Owes money' },
  { key: 'due', label: 'Due soon' },
  { key: 'expired', label: 'Expired' },
  { key: 'active', label: 'Active' },
  { key: 'paused', label: 'Paused' },
  { key: 'inactive', label: 'Inactive' }
];

const statusText = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-destructive',
  neutral: 'text-muted-foreground'
};

const Members = () => {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await axios.get('/api/members');
      setMembers(res.data.members);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  // Work out every member's status once; filters, counts and rows all reuse it.
  const withStatus = useMemo(
    () => members.map((m) => ({ ...m, status: getMemberStatus(m) })),
    [members]
  );

  const counts = useMemo(() => {
    const c = { all: withStatus.length };
    withStatus.forEach((m) => {
      c[m.status.key] = (c[m.status.key] || 0) + 1;
      if (m.balance > 0) c.owes = (c.owes || 0) + 1;
    });
    return c;
  }, [withStatus]);

  const term = search.toLowerCase().trim();
  const termDigits = digitsOnly(search);

  const visible = withStatus.filter((m) => {
    if (filter === 'owes' ? !(m.balance > 0) : filter !== 'all' && m.status.key !== filter) return false;
    if (!term) return true;
    return (
      m.fullName.toLowerCase().includes(term) ||
      (m.address || '').toLowerCase().includes(term) ||
      m.membershipId.toLowerCase().includes(term) ||
      (termDigits.length >= 3 && digitsOnly(m.phoneNumber).includes(termDigits))
    );
  });

  const handleExport = () => {
    downloadCSV(
      `members-${format(new Date(), 'yyyy-MM-dd')}.csv`,
      ['Name', 'Membership ID', 'Phone', 'Email', 'Address', 'Status', 'Plan', 'Expires', 'Total Visits'],
      visible.map((m) => [
        m.fullName,
        m.membershipId,
        m.phoneNumber,
        m.email || '',
        m.address || '',
        m.status.label,
        m.memberships[0]?.planName || '',
        m.memberships[0] ? format(new Date(m.memberships[0].endDate), 'yyyy-MM-dd') : '',
        m._count?.attendance || 0
      ])
    );
    toast.success('Members list downloaded');
  };

  if (failed) {
    return (
      <div className="text-center py-20">
        <p className="text-lg font-semibold">Couldn’t load members</p>
        <p className="text-muted-foreground mt-1 mb-6">Check your internet and try again.</p>
        <Button onClick={load}>
          <RefreshCw /> Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h1 className="display-caps text-[1.75rem]">Members</h1>
          {!loading && (
            <p className="text-muted-foreground">
              {counts.all} {counts.all === 1 ? 'person' : 'people'}
            </p>
          )}
        </div>
        {!loading && visible.length > 0 && (
          <Button variant="ghost" size="sm" onClick={handleExport} className="text-muted-foreground">
            <Download /> Download
          </Button>
        )}
      </div>

      {/* Search + filters stay pinned while scrolling */}
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] md:top-0 z-20 -mx-4 px-4 pt-1 pb-3 bg-background/95 backdrop-blur sm:-mx-6 sm:px-6 md:mx-0 md:px-0">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" size={20} />
          <Input
            type="search"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            placeholder="Search name, phone or area"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-14 pl-12 pr-12 text-[1.05rem] rounded-2xl [&::-webkit-search-cancel-button]:hidden"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full text-muted-foreground active:bg-accent"
            >
              <X size={20} />
            </button>
          )}
        </div>

        <div className="flex gap-2 mt-3 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((f) => {
            const n = f.key === 'all' ? counts.all : counts[f.key] || 0;
            if (f.key !== 'all' && f.key !== filter && n === 0) return null;
            const selected = filter === f.key;
            return (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={cn(
                  'shrink-0 h-10 px-4 rounded-full border text-sm font-semibold transition-colors',
                  selected
                    ? 'bg-foreground text-background border-foreground'
                    : 'bg-card text-foreground active:bg-accent'
                )}
              >
                {f.label}
                {!loading && <span className={cn('ml-1.5', selected ? 'opacity-70' : 'text-muted-foreground')}>{n}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3 mt-1">
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24 rounded-3xl" />
          ))}
        </div>
      ) : counts.all === 0 ? (
        <EmptyState
          icon={UserPlus}
          title="No members yet"
          text="Add your first member to get started."
          action={
            <Button asChild size="lg">
              <Link to="/members/add">
                <UserPlus /> Add member
              </Link>
            </Button>
          }
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Nobody found"
          text={search ? `No one matches “${search}”.` : 'No members in this list.'}
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearch('');
                setFilter('all');
              }}
            >
              Show everyone
            </Button>
          }
        />
      ) : (
        <ul className="space-y-3 mt-1">
          {visible.map((m) => (
            <MemberRow key={m.id} member={m} />
          ))}
        </ul>
      )}
    </div>
  );
};

const MemberRow = ({ member }) => {
  const { status } = member;
  const tel = callLink(member.phoneNumber);

  return (
    <li className="surface flex items-center">
      <Link to={`/members/${member.id}`} className="flex-1 min-w-0 flex items-center gap-3 p-4 pr-2 active:opacity-70">
        <MemberAvatar member={member} className="w-14 h-14 text-lg" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-[1.05rem] truncate">{member.fullName}</p>
            {status.key !== 'active' && (
              <Badge variant={status.tone} className="shrink-0">
                {status.label}
              </Badge>
            )}
          </div>
          {member.address && (
            <p className="flex items-start gap-1 text-[0.95rem] text-foreground/80 mt-0.5">
              <MapPin size={15} className="mt-[3px] shrink-0 text-muted-foreground" />
              <span className="line-clamp-2 break-words">{member.address}</span>
            </p>
          )}
          <p className={cn('text-sm font-medium mt-0.5', statusText[status.tone])}>
            {status.detail}
            {member.balance > 0 && <span className="text-destructive"> · owes {formatINR(member.balance)}</span>}
            {member.balance < 0 && <span className="text-success"> · {formatINR(-member.balance)} advance</span>}
          </p>
        </div>
      </Link>
      {tel && (
        <a
          href={tel}
          aria-label={`Call ${member.fullName}`}
          className="mr-3 w-12 h-12 shrink-0 rounded-full bg-success/10 text-success flex items-center justify-center active:scale-95 transition-transform"
        >
          <Phone size={20} />
        </a>
      )}
    </li>
  );
};

const EmptyState = ({ icon: Icon, title, text, action }) => (
  <div className="surface p-8 text-center mt-1">
    <div className="w-14 h-14 mx-auto rounded-2xl bg-muted text-muted-foreground flex items-center justify-center">
      <Icon size={26} />
    </div>
    <p className="font-semibold text-lg mt-3">{title}</p>
    <p className="text-muted-foreground mb-5">{text}</p>
    {action}
  </div>
);

export default Members;
