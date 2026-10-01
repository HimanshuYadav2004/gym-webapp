import { useState, useEffect, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  UserCheck,
  QrCode,
  Copy,
  Share2,
  Printer,
  LogOut,
  Download,
  MapPin,
  Search,
  ChevronDown,
  CalendarCheck
} from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import QRCodeLib from 'qrcode';
import { format, startOfMonth } from 'date-fns';
import { useAuth } from '../context/AuthContext';
import { downloadCSV } from '../utils/csv';
import { digitsOnly } from '../utils/phone';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import QRCode from '../components/QRCode';
import ActionSheet from '../components/ActionSheet';
import MemberAvatar from '../components/MemberAvatar';
import { Field } from '../components/form';

const POLL_INTERVAL = 8000;

// Trained today on a plan that has already ended (gym policy: allow, but flag it).
const planEnded = (member) => {
  const end = member.memberships?.[0]?.endDate;
  return !end || new Date(end) < new Date();
};

const Attendance = () => {
  const { user } = useAuth();
  const [today, setToday] = useState(null);
  const [members, setMembers] = useState([]);
  const [sheet, setSheet] = useState(null); // 'checkin' | 'qr'
  const prevCountRef = useRef(0);

  const checkInUrl = `${window.location.origin}/checkin/${user?.id}`;

  const fetchToday = async (silent = false) => {
    try {
      const res = await axios.get('/api/attendance/today');
      const next = res.data.attendance;
      if (silent && prevCountRef.current && next.length > prevCountRef.current) {
        toast.success(`${next[0].member.fullName} just came in`, { icon: '👋' });
      }
      prevCountRef.current = next.length;
      setToday(next);
    } catch {
      if (!silent) toast.error('Could not load today’s visits');
      setToday((t) => t ?? []);
    }
  };

  useEffect(() => {
    fetchToday();
    axios
      .get('/api/members', { params: { status: 'active' } })
      .then((res) => setMembers(res.data.members))
      .catch(() => {});
    const interval = setInterval(() => fetchToday(true), POLL_INTERVAL);
    return () => clearInterval(interval);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const checkIn = async (member) => {
    try {
      await axios.post('/api/attendance/checkin', { memberId: member.id });
      toast.success(`${member.fullName.split(' ')[0]} marked in`);
      setSheet(null);
      fetchToday();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not mark them in');
    }
  };

  const checkOut = async (record) => {
    try {
      await axios.post('/api/attendance/checkout', { attendanceId: record.id });
      toast.success(`${record.member.fullName.split(' ')[0]} marked as left`);
      fetchToday();
    } catch (error) {
      toast.error(error.response?.data?.error || 'Could not mark them as left');
    }
  };

  const inGym = today?.filter((a) => !a.checkOutTime).length ?? 0;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-[1.65rem] font-bold tracking-tight">Attendance</h1>
        <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
          Live
        </span>
      </div>

      {/* Today at a glance */}
      <section className="grid grid-cols-2 gap-3">
        <div className="surface p-4">
          <p className="text-sm text-muted-foreground">Came today</p>
          {today ? <p className="text-4xl font-bold tabular-nums mt-1">{today.length}</p> : <Skeleton className="h-10 w-12 mt-1" />}
        </div>
        <div className="surface p-4">
          <p className="text-sm text-muted-foreground">In the gym now</p>
          {today ? <p className="text-4xl font-bold tabular-nums mt-1 text-success">{inGym}</p> : <Skeleton className="h-10 w-12 mt-1" />}
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3">
        <Button size="lg" onClick={() => setSheet('checkin')}>
          <UserCheck /> Mark in
        </Button>
        <Button size="lg" variant="secondary" onClick={() => setSheet('qr')}>
          <QrCode /> Check-in QR
        </Button>
      </section>

      {/* Today's list */}
      <section>
        <h2 className="section-title mb-3">Today</h2>
        {!today ? (
          <div className="space-y-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[4.5rem] rounded-3xl" />
            ))}
          </div>
        ) : today.length === 0 ? (
          <div className="surface p-8 text-center">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-muted text-muted-foreground flex items-center justify-center">
              <CalendarCheck size={26} />
            </div>
            <p className="font-semibold text-lg mt-3">Nobody yet today</p>
            <p className="text-muted-foreground">Members scan the QR at the door, or you can mark them in.</p>
          </div>
        ) : (
          <div className="surface divide-y divide-border/70 overflow-hidden">
            {today.map((r) => (
              <div key={r.id} className="flex items-center gap-3 px-4 py-3">
                <Link to={`/members/${r.member.id}`} className="flex items-center gap-3 flex-1 min-w-0">
                  <MemberAvatar member={r.member} className="w-11 h-11" />
                  <span className="min-w-0">
                    <span className="block font-semibold truncate">{r.member.fullName}</span>
                    <span className="block text-sm text-muted-foreground">
                      {format(new Date(r.checkInTime), 'h:mm a')}
                      {r.checkOutTime && ` – ${format(new Date(r.checkOutTime), 'h:mm a')}`}
                      {planEnded(r.member) && <span className="text-destructive font-semibold"> · Plan ended</span>}
                    </span>
                  </span>
                </Link>
                {r.checkOutTime ? (
                  <Badge variant="neutral">Left</Badge>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => checkOut(r)}>
                    <LogOut /> Left
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <LocationLock />
      <Report />

      <CheckInSheet
        open={sheet === 'checkin'}
        onOpenChange={(o) => !o && setSheet(null)}
        members={members}
        alreadyIn={new Set((today || []).filter((r) => !r.checkOutTime).map((r) => r.member.id))}
        onPick={checkIn}
      />
      <QrSheet open={sheet === 'qr'} onOpenChange={(o) => !o && setSheet(null)} url={checkInUrl} gymName={user?.gymName} />
    </div>
  );
};

/* ---------------- Mark someone in: search + tap a name ---------------- */
const CheckInSheet = ({ open, onOpenChange, members, alreadyIn, onPick }) => {
  const [q, setQ] = useState('');
  useEffect(() => {
    if (open) setQ('');
  }, [open]);

  const term = q.toLowerCase().trim();
  const digits = digitsOnly(q);
  const list = useMemo(
    () =>
      members
        .filter(
          (m) =>
            !term ||
            m.fullName.toLowerCase().includes(term) ||
            (m.address || '').toLowerCase().includes(term) ||
            (digits.length >= 3 && digitsOnly(m.phoneNumber).includes(digits))
        )
        .slice(0, 50),
    [members, term, digits]
  );

  return (
    <ActionSheet open={open} onOpenChange={onOpenChange} title="Mark someone in" description="Tap the person who just came in">
      <div className="space-y-3">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" size={20} />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, phone or area"
            className="pl-12"
          />
        </div>
        <div className="divide-y divide-border/70">
          {list.map((m) => {
            const isIn = alreadyIn.has(m.id);
            return (
              <button
                key={m.id}
                disabled={isIn}
                onClick={() => onPick(m)}
                className="w-full flex items-center gap-3 py-3 text-left disabled:opacity-50 active:bg-accent rounded-xl"
              >
                <MemberAvatar member={m} className="w-11 h-11" />
                <span className="flex-1 min-w-0">
                  <span className="block font-semibold truncate">{m.fullName}</span>
                  {m.address && <span className="block text-sm text-muted-foreground truncate">{m.address}</span>}
                </span>
                {isIn && <Badge variant="success">In gym</Badge>}
              </button>
            );
          })}
          {list.length === 0 && <p className="py-8 text-center text-muted-foreground">Nobody found</p>}
        </div>
      </div>
    </ActionSheet>
  );
};

/* ---------------- QR: show, share, print a poster ---------------- */
const QrSheet = ({ open, onOpenChange, url, gymName }) => {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy the link');
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title: `${gymName} check-in`, url });
    } catch {
      /* user closed the share sheet */
    }
  };

  // A clean A4 poster in its own window: gym name, big QR, one line of help.
  const printPoster = async () => {
    const qr = await QRCodeLib.toDataURL(url, { width: 900, margin: 1 });
    const win = window.open('', '_blank');
    if (!win) {
      toast.error('Allow pop-ups to print the poster');
      return;
    }
    const safeName = (gymName || 'Our gym').replace(/[<>&"]/g, '');
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${safeName} – Check-in QR</title>
      <style>
        @page { size: A4; margin: 18mm; }
        body { font-family: Inter, system-ui, sans-serif; text-align: center; color: #0c0d11; margin: 0; }
        h1 { font-size: 40px; margin: 24px 0 4px; }
        p { font-size: 22px; color: #454d5f; margin: 0 0 28px; }
        img { width: 70%; max-width: 520px; }
        .steps { font-size: 20px; margin-top: 28px; line-height: 1.6; }
      </style></head><body>
      <h1>${safeName}</h1>
      <p>Scan to check in</p>
      <img src="${qr}" alt="Check-in QR code" />
      <div class="steps">1. Open your phone camera<br/>2. Point it at this code<br/>3. Tap the link and enter your phone number</div>
      <script>window.onload = () => { window.print(); };<\/script>
      </body></html>`);
    win.document.close();
  };

  return (
    <ActionSheet open={open} onOpenChange={onOpenChange} title="Check-in QR" description="Members scan this at the door to check themselves in">
      <div className="space-y-4 text-center">
        <div className="inline-block bg-white p-4 rounded-3xl border">
          <QRCode value={url} size={220} />
        </div>
        <Button size="lg" className="w-full" onClick={printPoster}>
          <Printer /> Print poster for the entrance
        </Button>
        <div className="grid grid-cols-2 gap-3">
          {typeof navigator !== 'undefined' && navigator.share && (
            <Button variant="secondary" onClick={share}>
              <Share2 /> Share
            </Button>
          )}
          <Button variant="secondary" onClick={copy} className={cn(!(typeof navigator !== 'undefined' && navigator.share) && 'col-span-2')}>
            <Copy /> Copy link
          </Button>
        </div>
      </div>
    </ActionSheet>
  );
};

/* ---------------- Only allow check-in at the gym ---------------- */
const LocationLock = () => {
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    axios.get('/api/attendance/location').then((res) => setStatus(res.data)).catch(() => {});
  }, []);

  const turnOn = () => {
    if (!navigator.geolocation) {
      toast.error('This phone can’t share its location');
      return;
    }
    setSaving(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await axios.put('/api/attendance/location', { latitude: pos.coords.latitude, longitude: pos.coords.longitude });
          setStatus((s) => ({ ...s, isSet: true }));
          toast.success('Done — members can only check in at the gym now');
        } catch {
          toast.error('Could not save the gym’s location');
        } finally {
          setSaving(false);
        }
      },
      () => {
        toast.error('Please allow location access, then try again');
        setSaving(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const turnOff = async () => {
    try {
      await axios.delete('/api/attendance/location');
      setStatus((s) => ({ ...s, isSet: false }));
      toast.success('Members can check in from anywhere again');
    } catch {
      toast.error('Could not change the setting');
    }
  };

  const on = !!status?.isSet;

  return (
    <section className="surface p-4">
      <div className="flex items-center gap-3">
        <span className={cn('w-11 h-11 rounded-2xl flex items-center justify-center shrink-0', on ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground')}>
          <MapPin size={20} />
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-semibold">Only allow check-in at the gym</p>
          <p className="text-sm text-muted-foreground">
            {on ? `Members must be within ${status.radiusMeters}m of the gym` : 'Turn on while you are at the gym'}
          </p>
        </div>
        <button
          role="switch"
          aria-checked={on}
          aria-label="Only allow check-in at the gym"
          disabled={saving || !status}
          onClick={on ? turnOff : turnOn}
          className={cn(
            'relative w-14 h-8 rounded-full transition-colors shrink-0 disabled:opacity-50',
            on ? 'bg-success' : 'bg-input'
          )}
        >
          <span className={cn('absolute top-1 left-1 w-6 h-6 rounded-full bg-white shadow transition-transform', on && 'translate-x-6')} />
        </button>
      </div>
      {saving && <p className="text-sm text-muted-foreground mt-3">Getting your location…</p>}
    </section>
  );
};

/* ---------------- Report: count + download for any dates ---------------- */
const Report = () => {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [to, setTo] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [rows, setRows] = useState(null);
  const [loading, setLoading] = useState(false);

  const run = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/api/attendance/report', { params: { startDate: from, endDate: `${to}T23:59:59` } });
      setRows(res.data.attendance);
    } catch {
      toast.error('Could not load the report');
    } finally {
      setLoading(false);
    }
  };

  const download = () => {
    downloadCSV(
      `attendance-${from}-to-${to}.csv`,
      ['Date', 'Member', 'Membership ID', 'Came in', 'Left'],
      rows.map((r) => [
        format(new Date(r.checkInTime), 'yyyy-MM-dd'),
        r.member.fullName,
        r.member.membershipId,
        format(new Date(r.checkInTime), 'hh:mm a'),
        r.checkOutTime ? format(new Date(r.checkOutTime), 'hh:mm a') : ''
      ])
    );
    toast.success('Attendance downloaded');
  };

  return (
    <section className="surface overflow-hidden">
      <button onClick={() => setOpen((v) => !v)} className="w-full flex items-center gap-3 p-4 text-left">
        <span className="w-11 h-11 rounded-2xl bg-muted text-muted-foreground flex items-center justify-center shrink-0">
          <Download size={20} />
        </span>
        <span className="flex-1">
          <span className="block font-semibold">Attendance report</span>
          <span className="block text-sm text-muted-foreground">Count or download visits for any dates</span>
        </span>
        <ChevronDown size={20} className={cn('text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="From" htmlFor="repFrom">
              <Input id="repFrom" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </Field>
            <Field label="To" htmlFor="repTo">
              <Input id="repTo" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </Field>
          </div>
          <Button variant="secondary" className="w-full" disabled={!from || !to || loading} onClick={run}>
            {loading ? 'Loading…' : 'Show report'}
          </Button>
          {rows && (
            <div className="rounded-2xl bg-muted/60 p-4 flex items-center justify-between gap-3">
              <p>
                <span className="text-2xl font-bold tabular-nums">{rows.length}</span>{' '}
                <span className="text-muted-foreground">visit{rows.length === 1 ? '' : 's'}</span>
              </p>
              <Button size="sm" onClick={download} disabled={rows.length === 0}>
                <Download /> Download
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default Attendance;
