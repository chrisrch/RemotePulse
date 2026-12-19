import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/axios';
import { authApi } from '../api/services';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { Input } from '../components/ui/Input';
import { useAuth } from '../context/AuthContext';
import { resetBodyScrollLock } from '../lib/scrollLock';
import { homePathForRole, type Role } from '../types';

const DEMO_ACCOUNTS: { role: Role; label: string; email: string; icon: 'users' | 'user' | 'shield' }[] = [
  { role: 'ADMIN_HRD', label: 'HRD Admin', email: 'hrd@absensi.test', icon: 'users' },
  { role: 'EMPLOYEE', label: 'Employee', email: 'budi@absensi.test', icon: 'user' },
  { role: 'SUPERVISOR', label: 'Supervisor', email: 'supervisor@absensi.test', icon: 'shield' },
];

export function LoginPage() {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation() as { state?: { from?: string } };
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (isAuthenticated && user) {
    return <Navigate to={homePathForRole(user.role)} replace />;
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await authApi.login(email.trim(), password);
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      resetBodyScrollLock();
      login(res.accessToken, res.user);
      const home = homePathForRole(res.user.role);
      window.scrollTo(0, 0);
      navigate(location.state?.from || home, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  const fill = (role: Role) => {
    const acct = DEMO_ACCOUNTS.find((a) => a.role === role);
    if (!acct) return;
    setEmail(acct.email);
    setPassword('password123');
    setError(null);
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Brand panel */}
      <div className="relative hidden w-[46%] overflow-hidden bg-slate-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="bg-grid-subtle absolute inset-0 opacity-60" />
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-600/30 blur-3xl" />
        <div className="absolute -bottom-32 -right-20 h-[28rem] w-[28rem] rounded-full bg-violet-600/20 blur-3xl" />

        <div className="relative flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-950/40">
            <Icon name="clock" size={21} />
          </div>
          <div className="leading-tight">
            <div className="text-base font-bold tracking-tight text-white">Absensi WFH</div>
            <div className="text-xs font-medium text-slate-400">Workforce Attendance</div>
          </div>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-3xl font-bold leading-tight tracking-tight text-white">
            Simple, accountable
            <br />
            <span className="bg-gradient-to-r from-indigo-300 to-violet-300 bg-clip-text text-transparent">
              remote attendance.
            </span>
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-400">
            Clock in with proof of work, monitor attendance across the organization, and keep a complete audit trail of
            every action.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            {[
              'Photo-verified WFH clock-in',
              'Real-time HRD monitoring',
              'Immutable activity audit trail',
            ].map((text) => (
              <li key={text} className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-500/20 text-indigo-300">
                  <Icon name="check" size={12} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <div className="relative text-xs text-slate-500">© {new Date().getFullYear()} Absensi WFH · Internal use only</div>
      </div>

      {/* Form panel */}
      <div className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-600/20">
              <Icon name="clock" size={21} />
            </div>
            <div className="leading-tight">
              <div className="text-base font-bold tracking-tight text-slate-900">Absensi WFH</div>
              <div className="text-xs font-medium text-slate-500">Workforce Attendance</div>
            </div>
          </div>

          <div className="mb-7">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Welcome back</h1>
            <p className="mt-1.5 text-sm text-slate-500">Sign in to your workspace to continue.</p>
          </div>

          <form onSubmit={onSubmit} className="space-y-5">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="email">
                Email address
              </label>
              <div className="relative">
                <Icon
                  name="mail"
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  required
                  placeholder="you@company.com"
                  className="!pl-10"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <Icon
                  name="lock"
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  placeholder="••••••••"
                  className="!pl-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" loading={loading}>
              {loading ? 'Signing in…' : 'Sign in'}
              {!loading && <Icon name="arrowRight" size={16} />}
            </Button>
          </form>

          <div className="mt-7 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Icon name="info" size={13} />
              Demo accounts
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.role}
                  type="button"
                  onClick={() => fill(acct.role)}
                  className="flex flex-col items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-2.5 text-xs font-medium text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <Icon name={acct.icon} size={16} />
                  {acct.label}
                </button>
              ))}
            </div>
            <p className="mt-3 text-center text-[11px] text-slate-400">All demo accounts use the password: password123</p>
          </div>
        </div>
      </div>
    </div>
  );
}
