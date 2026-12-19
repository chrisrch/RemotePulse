import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/axios';
import { profileApi } from '../api/services';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { Field, Input } from '../components/ui/Input';
import { PageHeader } from '../components/ui/PageHeader';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';
import { roleLabel } from '../types';

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

export function ProfilePage() {
  const { user, updateSession } = useAuth();
  const { showToast } = useToast();

  const canEditIdentity = user?.role !== 'EMPLOYEE';

  // Identity form (supervisor / HRD only)
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [identityPassword, setIdentityPassword] = useState('');
  const [savingIdentity, setSavingIdentity] = useState(false);
  const [identityError, setIdentityError] = useState<string | null>(null);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  if (!user) return null;

  const emailChanged = email.trim().toLowerCase() !== user.email;
  const nameChanged = fullName.trim() !== user.fullName;

  const submitIdentity = async (e: FormEvent) => {
    e.preventDefault();
    setIdentityError(null);
    if (!emailChanged && !nameChanged) {
      setIdentityError('Change your full name or email first.');
      return;
    }
    if (!fullName.trim()) {
      setIdentityError('Full name is required.');
      return;
    }
    if (!email.trim()) {
      setIdentityError('Email is required.');
      return;
    }
    if (emailChanged && !identityPassword) {
      setIdentityError('Enter your current password to change your email.');
      return;
    }
    setSavingIdentity(true);
    try {
      const res = await profileApi.update({
        fullName: nameChanged ? fullName.trim() : undefined,
        email: emailChanged ? email.trim().toLowerCase() : undefined,
        currentPassword: identityPassword || undefined,
      });
      updateSession(res.accessToken, res.user);
      setIdentityPassword('');
      showToast('Profile updated', 'success');
    } catch (err) {
      setIdentityError(getErrorMessage(err, 'Failed to update profile'));
    } finally {
      setSavingIdentity(false);
    }
  };

  const submitPassword = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    if (!currentPassword) {
      setPasswordError('Enter your current password.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await profileApi.update({ currentPassword, newPassword });
      updateSession(res.accessToken, res.user);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated', 'success');
    } catch (err) {
      setPasswordError(getErrorMessage(err, 'Failed to update password'));
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Account"
        title="My Profile"
        description={
          canEditIdentity
            ? 'Update your own name, email and password. You stay signed in after saving.'
            : 'Your name and email are managed by HRD. You can change your own password here.'
        }
        actions={
          <Badge tone="indigo">
            {roleLabel(user.role)}
          </Badge>
        }
      />

      <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-bold text-white">
          {initials(user.fullName)}
        </div>
        <div className="min-w-0">
          <div className="truncate text-base font-semibold text-slate-900">{user.fullName}</div>
          <div className="truncate text-sm text-slate-500">{user.email}</div>
          <div className="mt-1 text-xs text-slate-400">{roleLabel(user.role)}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Identity */}
        {canEditIdentity ? (
          <form
            onSubmit={submitIdentity}
            className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
          >
            <div>
              <h2 className="text-base font-semibold text-slate-900">Name & email</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                You can update your own details. Changing your email requires your current password.
              </p>
            </div>

            <Field label="Full name">
              <Input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                disabled={savingIdentity}
              />
            </Field>

            <Field label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                disabled={savingIdentity}
              />
            </Field>

            {emailChanged && (
              <Field label="Current password" hint="Required to confirm your email change.">
                <Input
                  type="password"
                  autoComplete="current-password"
                  value={identityPassword}
                  onChange={(e) => setIdentityPassword(e.target.value)}
                  placeholder="••••••••"
                  disabled={savingIdentity}
                />
              </Field>
            )}

            {identityError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                {identityError}
              </div>
            )}

            <Button type="submit" loading={savingIdentity} disabled={!emailChanged && !nameChanged}>
              Save Profile
            </Button>
          </form>
        ) : (
          <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Name & email</h2>
              <p className="mt-0.5 text-xs text-slate-500">Managed by HRD. Contact HRD to change your name or email.</p>
            </div>
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Full name</div>
                <div className="mt-0.5 text-sm font-medium text-slate-800">{user.fullName}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Email</div>
                <div className="mt-0.5 text-sm font-medium text-slate-800">{user.email}</div>
              </div>
            </div>
            <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              <Icon name="info" size={14} className="mt-0.5 shrink-0 text-slate-400" />
              <span>Ask your HRD administrator if any of these details are wrong.</span>
            </div>
          </div>
        )}

        {/* Password */}
        <form
          onSubmit={submitPassword}
          className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
        >
          <div>
            <h2 className="text-base font-semibold text-slate-900">Password</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Use at least 6 characters. You stay signed in after changing your password.
            </p>
          </div>

          <Field label="Current password">
            <Input
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              disabled={savingPassword}
            />
          </Field>

          <Field label="New password">
            <Input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              disabled={savingPassword}
            />
          </Field>

          <Field label="Confirm new password">
            <Input
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              disabled={savingPassword}
            />
          </Field>

          {passwordError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              {passwordError}
            </div>
          )}

          <Button type="submit" loading={savingPassword} disabled={!currentPassword || !newPassword}>
            Update Password
          </Button>
        </form>
      </div>
    </div>
  );
}
