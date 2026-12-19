import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from '../api/axios';
import { auditApi, type AuditQuery } from '../api/services';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Icon } from '../components/ui/Icon';
import { Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { roleLabel, roleTone, type AuditEvent, type AuditOutcome } from '../types';

const ACTIONS: { value: string; label: string }[] = [
  { value: '', label: 'All actions' },
  { value: 'auth.login', label: 'Login' },
  { value: 'employee.create', label: 'Employee create' },
  { value: 'employee.update', label: 'Employee update' },
  { value: 'employee.delete', label: 'Employee delete' },
  { value: 'attendance.clockIn', label: 'Attendance clock-in' },
  { value: 'attendance.update', label: 'Attendance update' },
  { value: 'attendance.review', label: 'Attendance review' },
  { value: 'profile.update', label: 'Profile update' },
];

const OUTCOMES: { value: string; label: string }[] = [
  { value: '', label: 'All outcomes' },
  { value: 'success', label: 'Success' },
  { value: 'failure', label: 'Failure' },
];

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
}

function actionLabel(action: string) {
  return ACTIONS.find((a) => a.value === action)?.label ?? action;
}

const ACTION_TONE: Record<string, 'sky' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'slate' | 'violet'> = {
  'auth.login': 'sky',
  'employee.create': 'emerald',
  'employee.update': 'indigo',
  'employee.delete': 'rose',
  'attendance.clockIn': 'amber',
  'attendance.update': 'indigo',
  'attendance.review': 'sky',
  'profile.update': 'violet',
};

export function SupervisorAuditPage() {
  const [rows, setRows] = useState<AuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [actor, setActor] = useState('');
  const [debouncedActor, setDebouncedActor] = useState('');
  const [action, setAction] = useState('');
  const [outcome, setOutcome] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<AuditEvent | null>(null);

  const [summary, setSummary] = useState<{ total: number; failures: number; actors: number } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedActor(actor.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(t);
  }, [actor]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: AuditQuery = {
        page,
        limit,
        actor: debouncedActor || undefined,
        action: action || undefined,
        outcome: (outcome as AuditOutcome) || undefined,
        from: from || undefined,
        to: to || undefined,
      };
      const data = await auditApi.list(params);
      setRows(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load audit events'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedActor, action, outcome, from, to]);

  const loadSummary = useCallback(async () => {
    try {
      const [all, failures] = await Promise.all([
        auditApi.list({ page: 1, limit: 100 }),
        auditApi.list({ page: 1, limit: 1, outcome: 'failure' }),
      ]);
      const actors = new Set(all.items.map((e) => e.actorEmail).filter(Boolean)).size;
      setSummary({ total: all.total, failures: failures.total, actors });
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

  const hasFilters = Boolean(actor || action || outcome || from || to);

  const columns: Column<AuditEvent>[] = [
    {
      key: 'ts',
      header: 'Time',
      render: (r) => (
        <span className="whitespace-nowrap font-medium text-slate-800">
          <span className="md:hidden">
            {new Date(r.ts).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </span>
          <span className="hidden md:inline">{formatDateTime(r.ts)}</span>
        </span>
      ),
    },
    {
      key: 'actorEmail',
      header: 'Actor',
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-800">{r.actorEmail ?? 'Unknown'}</div>
          {r.actorRole ? (
            <div className="mt-1">
              <Badge tone={roleTone(r.actorRole)}>{roleLabel(r.actorRole)}</Badge>
            </div>
          ) : (
            <div className="text-xs text-slate-500">—</div>
          )}
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (r) => (
        <Badge tone={ACTION_TONE[r.action] ?? 'slate'}>{actionLabel(r.action)}</Badge>
      ),
    },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (r) => (
        <Badge tone={r.outcome === 'success' ? 'emerald' : 'rose'} dot>
          {r.outcome === 'success' ? 'Success' : 'Failure'}
        </Badge>
      ),
    },
    {
      key: 'targetEmail',
      header: 'Target',
      render: (r) =>
        r.targetEmail ? (
          <span className="block max-w-[180px] truncate text-xs font-medium text-slate-700" title={r.targetEmail}>
            {r.targetEmail}
          </span>
        ) : (
          <span className="block max-w-[140px] truncate font-mono text-xs text-slate-400" title={r.targetId ?? undefined}>
            {r.targetId ?? '—'}
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Supervisor Oversight"
        title="Activity Audit Trail"
        description="Read-only log of logins and employee/attendance changes. Every entry records the verified actor, action, target and outcome."
        actions={
          <Badge tone="amber">
            <Icon name="shield" size={13} />
            Supervisor access
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total events" value={summary?.total ?? '—'} hint="Captured actions" icon="shield" tone="indigo" />
        <StatCard label="Failed actions" value={summary?.failures ?? '—'} hint="Rejected or invalid attempts" icon="alert" tone="amber" />
        <StatCard label="Distinct actors" value={summary?.actors ?? '—'} hint="Recent active accounts" icon="users" tone="sky" />
      </div>

      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex sm:flex-wrap sm:items-end">
        <div className="relative col-span-2 min-w-0 sm:min-w-[200px] sm:flex-1">
          <Icon
            name="search"
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={actor}
            onChange={(e) => setActor(e.target.value)}
            placeholder="Filter by actor email…"
            className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-base shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 sm:text-sm"
          />
        </div>
        <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-slate-500">
          Action
          <Select
            className="!w-full sm:!h-9 sm:!w-auto sm:!py-1.5"
            value={action}
            onChange={(e) => {
              setAction(e.target.value);
              setPage(1);
            }}
          >
            {ACTIONS.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-slate-500">
          Outcome
          <Select
            className="!w-full sm:!h-9 sm:!w-auto sm:!py-1.5"
            value={outcome}
            onChange={(e) => {
              setOutcome(e.target.value);
              setPage(1);
            }}
          >
            {OUTCOMES.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-slate-500">
          From
          <Input
            type="date"
            className="!w-full sm:!h-9 sm:!w-auto sm:!py-1.5"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-slate-500">
          To
          <Input
            type="date"
            className="!w-full sm:!h-9 sm:!w-auto sm:!py-1.5"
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
              setActor('');
              setAction('');
              setOutcome('');
              setFrom('');
              setTo('');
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
        rowKey={(r) => r.eventId}
        page={page}
        limit={limit}
        total={total}
        onPageChange={setPage}
        emptyText="No audit events match your filters"
        emptyIcon={<Icon name="shield" size={22} />}
        actions={(r) => (
          <Button size="sm" variant="secondary" onClick={() => setSelected(r)}>
            <Icon name="eye" size={14} />
            View
          </Button>
        )}
      />

      <Modal open={Boolean(selected)} title="Audit Event Detail" onClose={() => setSelected(null)} size="lg">
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Timestamp</div>
                <div className="mt-0.5 font-medium text-slate-800">{formatDateTime(selected.ts)}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Action</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <span className="font-medium text-slate-800">{actionLabel(selected.action)}</span>
                  <span className="font-mono text-xs text-slate-500">{selected.action}</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Actor</div>
                <div className="mt-0.5 font-medium text-slate-800">{selected.actorEmail ?? 'Unknown'}</div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {selected.actorRole ? (
                    <Badge tone={roleTone(selected.actorRole)}>{roleLabel(selected.actorRole)}</Badge>
                  ) : (
                    <span className="text-xs text-slate-500">—</span>
                  )}
                  {selected.actorId && <span className="text-xs text-slate-500">{selected.actorId}</span>}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Outcome</div>
                <div className="mt-1 flex items-center gap-2">
                  <Badge tone={selected.outcome === 'success' ? 'emerald' : 'rose'} dot>
                    {selected.outcome === 'success' ? 'Success' : 'Failure'} · HTTP {selected.statusCode}
                  </Badge>
                  <span className="text-xs text-slate-500">{selected.durationMs} ms</span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Target</div>
              <div className="mt-0.5 break-all text-sm font-medium text-slate-800">
                {selected.targetEmail ?? '—'}
              </div>
              {selected.targetId && (
                <div className="mt-1 break-all font-mono text-xs text-slate-500">{selected.targetId}</div>
              )}
            </div>

            {selected.reason && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
                <Icon name="alert" size={16} className="mt-0.5 shrink-0 text-rose-600" />
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-rose-500">Reason</div>
                  <div className="mt-0.5 text-sm text-rose-700">{selected.reason}</div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">IP Address</div>
                <div className="mt-0.5 font-mono text-xs text-slate-700">{selected.ip ?? '—'}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Trace ID</div>
                <div className="mt-0.5 break-all font-mono text-xs text-slate-700">{selected.traceId}</div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">User Agent</div>
                <div className="mt-0.5 break-all text-xs text-slate-700">{selected.userAgent ?? '—'}</div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
