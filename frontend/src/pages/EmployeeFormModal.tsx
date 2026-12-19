import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/axios';
import { Button } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import type { Employee, EmployeePayload, EmployeeUpdatePayload, Role } from '../types';

interface Props {
  employee: Employee | null; // null = create
  actorRole: Role;
  onClose: () => void;
  onCreate: (payload: EmployeePayload) => Promise<void>;
  onUpdate: (payload: EmployeeUpdatePayload) => Promise<void>;
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

export function EmployeeFormModal({ employee, actorRole, onClose, onCreate, onUpdate }: Props) {
  const isEdit = Boolean(employee);
  const isSupervisor = actorRole === 'SUPERVISOR';
  const [fullName, setFullName] = useState(employee?.fullName ?? '');
  const [email, setEmail] = useState(employee?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>('EMPLOYEE');
  const [jobTitle, setJobTitle] = useState(employee?.jobTitle ?? '');
  const [department, setDepartment] = useState(employee?.department ?? '');
  const [active, setActive] = useState(employee?.active ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim()) return setError('Full name is required');
    if (!email.trim()) return setError('Email is required');
    if (!isEdit && password.length < 6) return setError('Password must be at least 6 characters');
    setSaving(true);
    try {
      if (isEdit) {
        await onUpdate({
          fullName: fullName.trim(),
          email: email.trim(),
          jobTitle: jobTitle.trim() || null,
          department: department.trim() || null,
          active,
        });
      } else {
        await onCreate({
          email: email.trim(),
          fullName: fullName.trim(),
          password,
          role: isSupervisor ? role : 'EMPLOYEE',
          jobTitle: jobTitle.trim() || null,
          department: department.trim() || null,
          active,
        });
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save employee'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={isEdit ? 'Edit Employee' : 'Add Employee'}
      description={
        isEdit
          ? 'Update name, email, job details and status. Role and password cannot be changed here.'
          : isSupervisor
            ? 'Create a new account. Supervisors can create Employee, HRD Admin or Supervisor accounts.'
            : 'Create a new Employee account. HRD accounts can only be created by a supervisor.'
      }
      onClose={onClose}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="employee-form" loading={saving}>
            {isEdit ? 'Save Changes' : 'Create Employee'}
          </Button>
        </>
      }
    >
      <form id="employee-form" onSubmit={submit} className="space-y-5">
        {/* Identity preview */}
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white">
            {initials(fullName || email || 'New')}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-800">{fullName.trim() || 'New employee'}</div>
            <div className="truncate text-xs text-slate-500">{email.trim() || 'email@company.com'}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Full Name">
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Jane Doe" disabled={saving} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jane@company.com"
                disabled={saving}
              />
            </Field>
          </div>

          {!isEdit && (
            <div className="sm:col-span-2">
              <Field label="Password" hint="Minimum 6 characters.">
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  disabled={saving}
                />
              </Field>
            </div>
          )}

          {isEdit && (
            <div className="sm:col-span-2 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              <span>
                Role and password are locked here. The account owner can change their password from the{' '}
                <span className="font-semibold text-slate-800">My Profile</span> page.
              </span>
            </div>
          )}

          {!isEdit && (
            <Field label="Role">
              {isSupervisor ? (
                <Select value={role} onChange={(e) => setRole(e.target.value as Role)} disabled={saving}>
                  <option value="EMPLOYEE">Employee</option>
                  <option value="ADMIN_HRD">HRD Admin</option>
                  <option value="SUPERVISOR">Supervisor</option>
                </Select>
              ) : (
                <Input value="Employee" disabled />
              )}
            </Field>
          )}

          <Field label="Status">
            <Select
              value={active ? 'active' : 'inactive'}
              onChange={(e) => setActive(e.target.value === 'active')}
              disabled={saving}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
          <Field label="Job Title">
            <Input
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Software Engineer"
              disabled={saving}
            />
          </Field>
          <Field label="Department">
            <Input
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              placeholder="Engineering"
              disabled={saving}
            />
          </Field>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            {error}
          </div>
        )}
      </form>
    </Modal>
  );
}
