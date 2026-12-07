import { useEffect } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Building2, ScrollText, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { cn } from '@/lib/utils';

const navItems = [
  { to: '/admin/dashboard', icon: LayoutDashboard, label: 'Platform' },
  { to: '/admin/gyms', icon: Building2, label: 'Gyms', match: (p) => p.startsWith('/admin/gyms') || p.startsWith('/admin/members') },
  { to: '/admin/audit-log', icon: ScrollText, label: 'Audit log' }
];

// Same shell as the owner app: sidebar on desktop, dark top bar + bottom tabs on phones.
const SuperAdminLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (item) => (item.match ? item.match(pathname) : pathname === item.to);

  return (
    <div className="min-h-screen bg-background text-foreground md:flex">
      {/* Phone: top bar (dark so the iOS status bar stays readable) */}
      <header className="md:hidden fixed top-0 inset-x-0 z-30 bg-background/80 backdrop-blur-xl text-white border-b border-white/[0.06] pt-[env(safe-area-inset-top)]">
        <div className="h-14 flex items-center gap-3 px-4">
          <span className="w-9 h-9 rounded-xl bg-primary-500/15 text-primary-400 flex items-center justify-center shrink-0">
            <ShieldCheck size={18} />
          </span>
          <p className="font-semibold text-lg">GymKhata Admin</p>
        </div>
      </header>

      {/* Desktop: sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 h-screen sticky top-0 flex-col border-r bg-card">
        <div className="px-5 pt-6 pb-5 flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-800 text-white flex items-center justify-center shrink-0">
            <ShieldCheck size={20} />
          </span>
          <div className="min-w-0">
            <p className="font-semibold">GymKhata Admin</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
        </div>
        <nav className="flex-1 px-3 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={cn(
                'flex items-center gap-3 h-11 px-3 rounded-xl text-[0.95rem] font-medium transition-colors',
                isActive(item) ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              <item.icon size={20} />
              {item.label}
            </NavLink>
          ))}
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

      <main className="flex-1 min-w-0 pt-[calc(3.5rem+env(safe-area-inset-top))] pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pt-0 md:pb-0">
        <div className="max-w-[1400px] mx-auto p-4 sm:p-6 md:p-10">
          <Outlet />
        </div>
      </main>

      {/* Phone: bottom tabs */}
      <nav aria-label="Admin" className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-card/95 backdrop-blur border-t pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-4 h-[4.25rem]">
          {navItems.map((item) => {
            const active = isActive(item);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={cn('flex flex-col items-center justify-center gap-1', active ? 'text-primary' : 'text-muted-foreground')}
              >
                <item.icon size={24} strokeWidth={active ? 2.5 : 2} />
                <span className="text-xs font-semibold">{item.label}</span>
              </NavLink>
            );
          })}
          <button onClick={handleLogout} className="flex flex-col items-center justify-center gap-1 text-muted-foreground">
            <LogOut size={24} />
            <span className="text-xs font-semibold">Log out</span>
          </button>
        </div>
      </nav>
    </div>
  );
};

export default SuperAdminLayout;
