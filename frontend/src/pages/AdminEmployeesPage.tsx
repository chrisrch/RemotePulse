import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../api/axios';
import { employeeApi } from '../api/services';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Icon } from '../components/ui/Icon';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { useToast } from '../components/ui/Toast';
import { roleLabel, roleTone, type Employee, type EmployeePayload, type EmployeeUpdatePayload } from '../types';
import { EmployeeFormModal } from './EmployeeFormModal';
import { useAuth } from '../context/AuthContext';

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');
}

export function AdminEmployeesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [rows, setRows] = useState<Employee[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(8);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [deleting, setDeleting] = useState<Employee | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Summary counts (independent of search/paging)
  const [summary, setSummary] = useState<{ total: number; active: number; admins: number } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await employeeApi.list({ page, limit, search: debouncedSearch || undefined });
      setRows(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load employees'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch]);

  const loadSummary = useCallback(async () => {
    try {
      const data = await employeeApi.list({ page: 1, limit: 100 });
      setSummary({
        total: data.total,
        active: data.items.filter((e) => e.active).length,
        admins: data.items.filter((e) => e.role === 'ADMIN_HRD').length,
      });
    } catch {
      /* non-critical */
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleCreate = async (payload: EmployeePayload) => {
    await employeeApi.create(payload);
    showToast('Employee created', 'success');
    setFormOpen(false);
    setEditing(null);
    await Promise.all([load(), loadSummary()]);
  };

  const handleUpdate = async (payload: EmployeeUpdatePayload) => {
    if (!editing) return;
    await employeeApi.update(editing.id, payload);
    showToast('Employee updated', 'success');
    setFormOpen(false);
    setEditing(null);
    await Promise.all([load(), loadSummary()]);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await employeeApi.remove(deleting.id);
      showToast('Employee deleted', 'success');
      setDeleting(null);
      await Promise.all([load(), loadSummary()]);
    } catch (err) {
      showToast(getErrorMessage(err, 'Delete failed'), 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  const columns: Column<Employee>[] = [
    {
      key: 'fullName',
      header: 'Employee',
      render: (r) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 ring-1 ring-inset ring-slate-200">
            {initials(r.fullName)}
          </div>
          <div className="min-w-0">
            <div className="truncate font-semibold text-slate-800">{r.fullName}</div>
            <div className="truncate text-xs text-slate-500">{r.email}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (r) => (
        <Badge tone={roleTone(r.role)}>
          {roleLabel(r.role)}
        </Badge>
      ),
    },
    {
      key: 'jobTitle',
      header: 'Job Title / Dept',
      render: (r) => (
        <div>
          <div className="text-slate-700">{r.jobTitle || <span className="text-slate-400">—</span>}</div>
          <div className="text-xs text-slate-500">{r.department || '—'}</div>
        </div>
      ),
    },
    {
      key: 'active',
      header: 'Status',
      render: (r) => (
        <Badge tone={r.active ? 'emerald' : 'slate'} dot>
          {r.active ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="HRD Administration"
        title="Employee Data"
        description="Create, update and manage employee accounts across the organization."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Icon name="plus" size={16} />
            Add Employee
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total employees" value={summary?.total ?? '—'} hint="All registered accounts" icon="users" tone="indigo" />
        <StatCard label="Active accounts" value={summary?.active ?? '—'} hint="Can sign in and clock in" icon="check" tone="emerald" />
        <StatCard label="HRD admins" value={summary?.admins ?? '—'} hint="Administrative accounts" icon="shield" tone="amber" />
      </div>

      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-3">
        <div className="relative w-full">
          <Icon
            name="search"
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search employees…"
            className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10"
          />
        </div>
        {debouncedSearch && (
          <div className="sm:col-span-2">
            <Button size="sm" variant="ghost" onClick={() => setSearch('')}>
              <Icon name="x" size={14} />
              Clear search
            </Button>
          </div>
        )}
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        loading={loading}
        error={error}
        rowKey={(r) => r.id}
        page={page}
        limit={limit}
        total={total}
        onPageChange={setPage}
        emptyText="No employees match your search"
        emptyIcon={<Icon name="users" size={22} />}
        actions={(r) => {
          const isSupervisor = user?.role === 'SUPERVISOR';
          const locked = !isSupervisor && (r.role === 'SUPERVISOR' || r.role === 'ADMIN_HRD');
          if (locked) {
            return (
              <span className="text-xs text-slate-400">
                {r.role === 'SUPERVISOR' ? 'Supervisor only' : 'Protected'}
              </span>
            );
          }
          return (
            <div className="flex justify-end gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setEditing(r);
                  setFormOpen(true);
                }}
              >
                <Icon name="edit" size={14} />
                Edit
              </Button>
              <Button size="sm" variant="secondary" className="!text-rose-600 hover:!border-rose-200 hover:!bg-rose-50" onClick={() => setDeleting(r)}>
                <Icon name="trash" size={14} />
                Delete
              </Button>
            </div>
          );
        }}
      />

      {formOpen && (
        <EmployeeFormModal
          employee={editing}
          actorRole={user?.role ?? 'ADMIN_HRD'}
          onClose={() => {
            setFormOpen(false);
            setEditing(null);
          }}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
        />
      )}

      <Modal
        open={Boolean(deleting)}
        title="Delete Employee"
        onClose={() => setDeleting(null)}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)} disabled={deleteBusy}>
              Cancel
            </Button>
            <Button variant="danger" onClick={confirmDelete} loading={deleteBusy}>
              Delete Employee
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600">
            <Icon name="alert" size={18} />
          </div>
          <p className="text-sm leading-relaxed text-slate-600">
            Delete <span className="font-semibold text-slate-900">{deleting?.fullName}</span> ({deleting?.email})? Their
            attendance records will also be removed. This action cannot be undone.
          </p>
        </div>
      </Modal>
    </div>
  );
}
