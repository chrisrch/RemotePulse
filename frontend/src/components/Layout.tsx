import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { lockBodyScroll, unlockBodyScroll } from '../lib/scrollLock';
import { roleLabel, type Role } from '../types';
import { Icon, type IconName } from './ui/Icon';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
}

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  EMPLOYEE: [
    { to: '/employee/attendance', label: 'My Attendance', icon: 'clock' },
    { to: '/profile', label: 'My Profile', icon: 'user' },
  ],
  ADMIN_HRD: [
    { to: '/admin/employees', label: 'Employees', icon: 'users' },
    { to: '/admin/attendance', label: 'Attendance Monitor', icon: 'activity' },
    { to: '/profile', label: 'My Profile', icon: 'user' },
  ],
  SUPERVISOR: [
    { to: '/supervisor/employees', label: 'Employees', icon: 'users' },
    { to: '/supervisor/audit', label: 'Audit Trail', icon: 'shield' },
    { to: '/profile', label: 'My Profile', icon: 'user' },
  ],
};

const PORTAL_LABEL: Record<Role, string> = {
  EMPLOYEE: 'Employee Portal',
  ADMIN_HRD: 'HRD Administration',
  SUPERVISOR: 'Supervisor Oversight',
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

function AppLogo() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-950/40">
        <Icon name="clock" size={19} />
      </div>
      <div className="leading-tight">
        <div className="text-sm font-bold tracking-tight text-white">Absensi WFH</div>
        <div className="text-[11px] font-medium text-slate-400">Workforce Attendance</div>
      </div>
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close the drawer whenever the route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // Lock body scroll while the mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    lockBodyScroll();
    return () => unlockBodyScroll();
  }, [mobileOpen]);

  if (!user) return null;
  const links = NAV_BY_ROLE[user.role];
  const activeLink = links.find(
    (l) => location.pathname === l.to || location.pathname.startsWith(`${l.to}/`),
  );

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-slate-900">
      <div className="flex h-16 items-center justify-between px-5">
        <AppLogo />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <Icon name="x" size={18} />
        </button>
      </div>

      <div className="px-3 pt-2">
        <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          {PORTAL_LABEL[user.role]}
        </div>
        <nav className="space-y-1">
          {links.map((l) => {
            const active = location.pathname === l.to || location.pathname.startsWith(`${l.to}/`);
            return (
              <Link
                key={l.to}
                to={l.to}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-950/30'
                    : 'text-slate-400 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <Icon name={l.icon} size={18} />
                {l.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="rounded-xl border border-slate-800 bg-slate-800/50 p-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-600 to-slate-700 text-xs font-bold text-white ring-2 ring-slate-700">
              {initials(user.fullName)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-white">{user.fullName}</div>
              <div className="truncate text-xs text-slate-400">{roleLabel(user.role)}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
          >
            <Icon name="logout" size={15} />
            Sign out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">{sidebar}</aside>

      {/* Mobile / tablet drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="animate-fade-in absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="animate-fade-in absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">{sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Mobile / tablet top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white/90 px-3 backdrop-blur lg:hidden sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Icon name="menu" size={20} />
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
                <Icon name="clock" size={15} />
              </div>
              <span className="truncate text-sm font-bold text-slate-900">
                {activeLink?.label ?? 'Absensi WFH'}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden text-right text-xs leading-tight sm:block">
              <span className="block max-w-[140px] truncate font-semibold text-slate-700">{user.fullName}</span>
              <span className="block text-slate-400">{roleLabel(user.role)}</span>
            </span>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white shadow-sm"
              aria-label="Account menu"
            >
              {initials(user.fullName)}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl px-4 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:py-8">
          <div className="animate-fade-in">{children}</div>
        </main>
      </div>
    </div>
  );
}
