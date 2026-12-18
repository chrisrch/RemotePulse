import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../api/axios';
import { attendanceApi } from '../api/services';
import { PhotoImage } from '../components/PhotoImage';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Icon } from '../components/ui/Icon';
import { Input } from '../components/ui/Input';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { Modal } from '../components/ui/Modal';
import type { Attendance } from '../types';

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
}

export function AdminAttendancePage() {
  const [rows, setRows] = useState<Attendance[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Attendance | null>(null);

  const [summary, setSummary] = useState<{ total: number; today: number; employees: number } | null>(null);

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
      const data = await attendanceApi.listAll({
        page,
        limit,
        search: debouncedSearch || undefined,
        from: from || undefined,
        to: to || undefined,
      });
      setRows(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load attendance records'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, from, to]);

  const loadSummary = useCallback(async () => {
    try {
      const today = new Date().toISOString().slice(0, 10);
      const [all, todayData] = await Promise.all([
        attendanceApi.listAll({ page: 1, limit: 100 }),
        attendanceApi.listAll({ page: 1, limit: 1, from: today, to: today }),
      ]);
      const uniqueEmployees = new Set(all.items.map((r) => r.employeeId)).size;
      setSummary({ total: all.total, today: todayData.total, employees: uniqueEmployees });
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

  const hasFilters = Boolean(from || to || search);

  const columns: Column<Attendance>[] = [
    {
      key: 'clockInAt',
      header: 'Clock-in Timestamp',
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-800">{formatDateTime(r.clockInAt)}</div>
          <div className="text-xs text-slate-500">Date: {r.date}</div>
        </div>
      ),
    },
    {
      key: 'employeeName',
      header: 'Employee',
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-800">{r.employeeName ?? 'Unknown'}</div>
          <div className="text-xs text-slate-500">{r.employeeEmail ?? '-'}</div>
        </div>
      ),
    },
    {
      key: 'photoPath',
      header: 'Proof Photo',
      render: (r) => <PhotoImage path={r.photoPath} className="block h-14 w-14" />,
    },
    {
      key: 'note',
      header: 'Note',
      render: (r) => r.note || <span className="text-slate-400">—</span>,
    },
  ];

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="HRD Administration"
        title="Attendance Monitoring"
        description="View-only monitoring of all employee attendance records. Timestamps and proof photos cannot be edited here."
        actions={
          <Badge tone="slate">
            <Icon name="eye" size={13} />
            View-only
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total records" value={summary?.total ?? '—'} hint="All attendance entries" icon="activity" tone="indigo" />
        <StatCard label="Clock-ins today" value={summary?.today ?? '—'} hint="Submitted today (UTC)" icon="clock" tone="emerald" />
        <StatCard label="Employees tracked" value={summary?.employees ?? '—'} hint="Distinct employees (recent)" icon="users" tone="sky" />
      </div>

      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex sm:flex-wrap sm:items-end">
          <div className="relative col-span-2 min-w-0 sm:min-w-[220px] sm:flex-1">
            <Icon
              name="search"
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search employee name or email…"
              className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-base shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 sm:text-sm"
            />
          </div>
          <label className="min-w-0 text-xs font-medium text-slate-500">
            From
            <Input
              type="date"
              className="mt-1 !w-full sm:!h-9 sm:!w-auto sm:!py-1.5"
              value={from}
              onChange={(e) => {
                setFrom(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="min-w-0 text-xs font-medium text-slate-500">
            To
            <Input
              type="date"
              className="mt-1 !w-full sm:!h-9 sm:!w-auto sm:!py-1.5"
              value={to}
              onChange={(e) => {
                setTo(e.target.value);
                setPage(1);
              }}
            />
          </label>
          {hasFilters && (
            <Button
              size="sm"
              variant="secondary"
              className="col-span-2 h-10 sm:h-8"
              onClick={() => {
                setFrom('');
                setTo('');
                setSearch('');
                setPage(1);
              }}
            >
              <Icon name="refresh" size={14} />
              Reset filters
            </Button>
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
          emptyText="No attendance records found"
          emptyIcon={<Icon name="activity" size={22} />}
          actions={(r) => (
            <Button size="sm" variant="secondary" onClick={() => setSelected(r)}>
              <Icon name="eye" size={14} />
              View
            </Button>
          )}
        />
      </div>

      <Modal open={Boolean(selected)} title="Attendance Detail" onClose={() => setSelected(null)} size="lg">
        {selected && (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-5">
            <div className="space-y-4 text-sm sm:col-span-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Employee</div>
                <div className="mt-0.5 font-semibold text-slate-900">{selected.employeeName ?? 'Unknown'}</div>
                <div className="text-slate-500">{selected.employeeEmail ?? '-'}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Date</div>
                <div className="mt-0.5 font-medium text-slate-800">{selected.date}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Clock-in Timestamp</div>
                <div className="mt-0.5 font-medium text-slate-800">{formatDateTime(selected.clockInAt)}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Note</div>
                <div className="mt-0.5 text-slate-700">{selected.note || '—'}</div>
              </div>
            </div>
            <div className="sm:col-span-3">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Proof of Work</div>
              <PhotoImage path={selected.photoPath} className="aspect-[4/3] w-full rounded-xl" />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
