import { useEffect, useState } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Users,
  Plus,
  IndianRupee,
  Menu,
  CalendarCheck,
  Settings2,
  LogOut,
  ChevronRight,
  Dumbbell
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet';

// Step-by-step flows that own the bottom of the screen (their own big
// "Next" button), so the tab bar steps aside while they're open.
const FOCUS_ROUTES = ['/members/add'];

// The four things an owner does day to day, in thumb reach.
const tabs = [
  { to: '/dashboard', label: 'Home', icon: Home, match: (p) => p === '/dashboard' },
  { to: '/members', label: 'Members', icon: Users, match: (p) => p.startsWith('/members') && p !== '/members/add' },
  { to: '/members/add', label: 'Add', icon: Plus, primary: true, match: (p) => p === '/members/add' },
  { to: '/due-members', label: 'Money', icon: IndianRupee, match: (p) => p === '/due-members' || p === '/payments' }
];

// Less frequent destinations, tucked behind "More".
const moreLinks = [
  { to: '/attendance', label: 'Attendance & QR check-in', hint: 'Who came today, print your QR code', icon: CalendarCheck },
  { to: '/settings', label: 'Gym settings', hint: 'Admission fee, grace days, pauses', icon: Settings2 }
];

const Layout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);

  const isFocus = FOCUS_ROUTES.includes(pathname);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const handleLogout = () => {
    setMoreOpen(false);
    logout();
    navigate('/login');
  };

  const goTo = (to) => {
    setMoreOpen(false);
    navigate(to);
  };

  const moreActive = moreLinks.some((l) => l.to === pathname && !tabs.some((t) => t.match(pathname)));

  return (
    <div className="min-h-screen bg-background text-foreground md:flex">
      {/* ---------- Phone: top bar ----------
          Always dark: as an iOS home-screen app the status bar text is white
          (black-translucent), so a light bar would hide the clock and battery. */}
      <header className="md:hidden fixed top-0 inset-x-0 z-30 bg-background/80 backdrop-blur-xl text-white border-b border-white/[0.06] pt-[env(safe-area-inset-top)]">
        <div className="h-14 flex items-center gap-3 px-4">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-primary-800 text-white shrink-0">
            <Dumbbell size={18} />
          </div>
          <p className="font-semibold text-lg truncate">{user?.gymName || 'My Gym'}</p>
        </div>
      </header>

      {/* ---------- Desktop: sidebar ---------- */}
      <aside className="hidden md:flex w-64 shrink-0 h-screen sticky top-0 flex-col border-r bg-card">
        <div className="px-5 pt-6 pb-5 flex items-center gap-3">
          <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-800 text-white shrink-0">
            <Dumbbell size={20} />
          </div>
          <div className="min-w-0">
            <p className="font-semibold truncate">{user?.gymName || 'My Gym'}</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
        </div>

        <nav className="flex-1 px-3 space-y-1">
          {[...tabs, ...moreLinks.map((l) => ({ ...l, match: (p) => p === l.to }))].map((item) => {
            const active = item.match(pathname);
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn(
                  'flex items-center gap-3 h-11 px-3 rounded-xl text-[0.95rem] font-medium transition-colors',
                  item.primary
                    ? 'bg-primary text-primary-foreground hover:bg-primary/90 my-2'
                    : active
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                <Icon size={20} />
                {item.primary ? 'Add member' : item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 h-11 px-3 rounded-xl text-[0.95rem] font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
          >
            <LogOut size={20} />
            Log out
          </button>
        </div>
      </aside>

      {/* ---------- Page ---------- */}
      <main
        className={cn(
          'flex-1 min-w-0 pt-[calc(3.5rem+env(safe-area-inset-top))] md:pt-0 md:pb-0',
          !isFocus && 'pb-[calc(5.5rem+env(safe-area-inset-bottom))]'
        )}
      >
        <div className="max-w-[1400px] mx-auto p-4 sm:p-6 md:p-10">
          <Outlet />
        </div>
      </main>

      {/* ---------- Phone: bottom tab bar ---------- */}
      <nav
        aria-label="Main"
        hidden={isFocus}
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-card/95 backdrop-blur border-t pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-[4.25rem]">
          {tabs.map((tab) => {
            const active = tab.match(pathname);
            const Icon = tab.icon;

            if (tab.primary) {
              return (
                <NavLink key={tab.to} to={tab.to} className="flex flex-col items-center justify-center gap-0.5" aria-label="Add member">
                  <span
                    className={cn(
                      'flex items-center justify-center w-12 h-12 -mt-5 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-card transition-transform active:scale-95',
                      active && 'scale-105'
                    )}
                  >
                    <Icon size={26} strokeWidth={2.5} />
                  </span>
                  <span className={cn('text-xs font-semibold', active ? 'text-primary' : 'text-muted-foreground')}>
                    {tab.label}
                  </span>
                </NavLink>
              );
            }

            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 transition-colors',
                  active ? 'text-primary' : 'text-muted-foreground'
                )}
              >
                <Icon size={24} strokeWidth={active ? 2.5 : 2} />
                <span className="text-xs font-semibold">{tab.label}</span>
              </NavLink>
            );
          })}

          <button
            onClick={() => setMoreOpen(true)}
            className={cn(
              'flex flex-col items-center justify-center gap-1 transition-colors',
              moreActive || moreOpen ? 'text-primary' : 'text-muted-foreground'
            )}
          >
            <Menu size={24} strokeWidth={moreActive ? 2.5 : 2} />
            <span className="text-xs font-semibold">More</span>
          </button>
        </div>
      </nav>

      {/* ---------- Phone: "More" sheet ---------- */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          className="rounded-t-3xl px-4 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-foreground"
        >
          <SheetHeader className="text-left px-2 mb-2">
            <SheetTitle className="text-xl">{user?.gymName || 'My Gym'}</SheetTitle>
            <SheetDescription>{user?.email}</SheetDescription>
          </SheetHeader>

          <div className="space-y-2">
            {moreLinks.map((link) => {
              const Icon = link.icon;
              return (
                <button
                  key={link.to}
                  onClick={() => goTo(link.to)}
                  className="w-full flex items-center gap-4 p-4 rounded-2xl bg-secondary text-left active:scale-[0.99] transition-transform"
                >
                  <span className="flex items-center justify-center w-11 h-11 rounded-xl bg-card text-primary shrink-0">
                    <Icon size={22} />
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold">{link.label}</span>
                    <span className="block text-sm text-muted-foreground">{link.hint}</span>
                  </span>
                  <ChevronRight size={20} className="text-muted-foreground shrink-0" />
                </button>
              );
            })}

            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-4 p-4 rounded-2xl text-destructive active:bg-destructive/10 transition-colors"
            >
              <span className="flex items-center justify-center w-11 h-11 rounded-xl bg-destructive/10 shrink-0">
                <LogOut size={22} />
              </span>
              <span className="font-semibold">Log out</span>
            </button>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};

export default Layout;
