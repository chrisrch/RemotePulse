import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/axios';
import { attendanceApi } from '../api/services';
import { PhotoImage } from '../components/PhotoImage';
import { Badge, type BadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Icon } from '../components/ui/Icon';
import { Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { useToast } from '../components/ui/Toast';
import type { Attendance, AttendanceStatus } from '../types';

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'medium' });
}

const STATUS_META: Record<AttendanceStatus, { label: string; tone: BadgeTone }> = {
  PENDING: { label: 'Pending review', tone: 'amber' },
  APPROVED: { label: 'Approved', tone: 'emerald' },
  REJECTED: { label: 'Rejected', tone: 'rose' },
};

function StatusBadge({ status }: { status: AttendanceStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.PENDING;
  return (
    <Badge tone={meta.tone} dot>
      {meta.label}
    </Badge>
  );
}

function wasUpdated(row: Attendance) {
  return new Date(row.updatedAt).getTime() > new Date(row.clockInAt).getTime();
}

export function AdminAttendancePage() {
  const { showToast } = useToast();
  const [rows, setRows] = useState<Attendance[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [status, setStatus] = useState<'' | AttendanceStatus>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Attendance | null>(null);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [reviewNote, setReviewNote] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);

  const [summary, setSummary] = useState<{
    total: number;
    pending: number;
    approved: number;
    rejected: number;
  } | null>(null);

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
        status: status || undefined,
      });
      setRows(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load attendance records'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, from, to, status]);

  const loadSummary = useCallback(async () => {
    try {
      const [pending, approved, rejected] = await Promise.all([
        attendanceApi.listAll({ page: 1, limit: 1, status: 'PENDING' }),
        attendanceApi.listAll({ page: 1, limit: 1, status: 'APPROVED' }),
        attendanceApi.listAll({ page: 1, limit: 1, status: 'REJECTED' }),
      ]);
      setSummary({
        total: pending.total + approved.total + rejected.total,
        pending: pending.total,
        approved: approved.total,
        rejected: rejected.total,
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

  const submitReview = async (e: FormEvent, decision: 'APPROVED' | 'REJECTED') => {
    e.preventDefault();
    if (!reviewingId) return;
    const note = reviewNote.trim();
    if (decision === 'REJECTED' && !note) {
      setReviewError('Tell the employee why the photo was rejected (e.g. "Photo is unclear, please retake").');
      return;
    }
    setReviewError(null);
    setReviewing(true);
    try {
      const updated = await attendanceApi.review(reviewingId, {
        status: decision,
        reviewNote: note || undefined,
      });
      showToast(decision === 'APPROVED' ? 'Attendance approved' : 'Attendance rejected', 'success');
      setReviewingId(null);
      setReviewNote('');
      setSelected(updated);
      await Promise.all([load(), loadSummary()]);
    } catch (err) {
      setReviewError(getErrorMessage(err, 'Failed to review attendance'));
    } finally {
      setReviewing(false);
    }
  };

  const openReview = (row: Attendance) => {
    if (row.status !== 'PENDING') return;
    setSelected(row);
    setReviewingId(row.id);
    setReviewNote('');
    setReviewError(null);
  };

  const hasFilters = Boolean(from || to || search || status);

  const columns: Column<Attendance>[] = [
    {
      key: 'clockInAt',
      header: 'Clock-in Timestamp',
      render: (r) => (
        <div>
          <div className="font-semibold text-slate-800">{formatDateTime(r.clockInAt)}</div>
          <div className="text-xs text-slate-500">Date: {r.date}</div>
          {wasUpdated(r) && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
              <Badge tone="slate">Updated</Badge>
              <span>{formatDateTime(r.updatedAt)}</span>
            </div>
          )}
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
    {
      key: 'status',
      header: 'Status',
      render: (r) => (
        <div className="space-y-1">
          <StatusBadge status={r.status} />
          {r.reviewNote && (
            <div className="max-w-[200px] truncate text-xs text-slate-500" title={r.reviewNote}>
              {r.reviewNote}
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="HRD Administration"
        title="Attendance Review"
        description="Review each proof-of-work photo. Approve valid submissions or reject suspicious ones so the employee must replace the photo."
        actions={
          <Badge tone="slate">
            <Icon name="eye" size={13} />
            Review queue
          </Badge>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <StatCard label="Total records" value={summary?.total ?? '—'} hint="All attendance entries" icon="activity" tone="indigo" />
        <StatCard label="Pending review" value={summary?.pending ?? '—'} hint="Waiting for HRD check" icon="clock" tone="amber" />
        <StatCard label="Approved" value={summary?.approved ?? '—'} hint="Photo accepted" icon="check" tone="emerald" />
        <StatCard label="Rejected" value={summary?.rejected ?? '—'} hint="Photo must be replaced" icon="alert" tone="slate" />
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
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-slate-500">
            Status
            <Select
              className="!w-full sm:!h-9 sm:!w-auto sm:!py-1.5"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as '' | AttendanceStatus);
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="PENDING">Pending review</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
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
                setFrom('');
                setTo('');
                setSearch('');
                setStatus('');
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
            <div className="flex justify-end gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => setSelected(r)}>
                <Icon name="eye" size={14} />
                View
              </Button>
              <Button
                size="sm"
                variant={r.status === 'PENDING' ? 'primary' : 'secondary'}
                disabled={r.status !== 'PENDING'}
                title={
                  r.status === 'PENDING'
                    ? undefined
                    : r.status === 'APPROVED'
                      ? 'Already approved'
                      : 'Rejected — waiting for the employee to replace the photo'
                }
                onClick={() => openReview(r)}
              >
                <Icon name="shield" size={14} />
                {r.status === 'PENDING' ? 'Review' : 'Reviewed'}
              </Button>
            </div>
          )}
        />
      </div>

      {/* View detail modal */}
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
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Status</div>
                <div className="mt-1">
                  <StatusBadge status={selected.status} />
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Date</div>
                <div className="mt-0.5 font-medium text-slate-800">{selected.date}</div>
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Clock-in Timestamp</div>
                <div className="mt-0.5 font-medium text-slate-800">{formatDateTime(selected.clockInAt)}</div>
                {wasUpdated(selected) && (
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-amber-700">
                    <Badge tone="amber">Updated</Badge>
                    <span>{formatDateTime(selected.updatedAt)}</span>
                  </div>
                )}
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Note</div>
                <div className="mt-0.5 text-slate-700">{selected.note || '—'}</div>
              </div>
              {selected.reviewNote && (
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Review Note</div>
                  <div className="mt-0.5 text-slate-700">{selected.reviewNote}</div>
                  {selected.reviewedAt && (
                    <div className="mt-0.5 text-xs text-slate-500">{formatDateTime(selected.reviewedAt)}</div>
                  )}
                </div>
              )}
            </div>
            <div className="sm:col-span-3">
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Proof of Work</div>
              <PhotoImage path={selected.photoPath} variant="full" className="aspect-[4/3] w-full rounded-xl" />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button size="sm" disabled={selected.status !== 'PENDING'} onClick={() => openReview(selected)}>
                  <Icon name="shield" size={14} />
                  {selected.status === 'PENDING' ? 'Review this attendance' : 'Already reviewed'}
                </Button>
                {selected.status !== 'PENDING' && (
                  <span className="text-xs text-slate-500">
                    {selected.status === 'APPROVED'
                      ? 'Approved — no further action.'
                      : 'Rejected — employee must replace the photo, then it returns to the review queue.'}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Review modal */}
      <Modal
        open={Boolean(reviewingId && selected)}
        title="Review Attendance Proof"
        description="Check the photo carefully. Reject if the photo looks fake, reused or unclear — the employee must replace it before it counts."
        onClose={() => {
          if (!reviewing) {
            setReviewingId(null);
            setReviewNote('');
            setReviewError(null);
          }
        }}
        size="lg"
      >
        {selected && reviewingId === selected.id && (
          <form onSubmit={(e) => void submitReview(e, 'APPROVED')} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Proof Photo</div>
                <PhotoImage path={selected.photoPath} variant="full" className="aspect-[4/3] w-full rounded-xl" />
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Employee</div>
                  <div className="mt-0.5 font-semibold text-slate-900">{selected.employeeName ?? 'Unknown'}</div>
                  <div className="text-slate-500">{selected.employeeEmail ?? '-'}</div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Date / Clock-in</div>
                  <div className="mt-0.5 font-medium text-slate-800">{selected.date}</div>
                  <div className="text-slate-500">{formatDateTime(selected.clockInAt)}</div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Note</div>
                  <div className="mt-0.5 text-slate-700">{selected.note || '—'}</div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Current Status</div>
                  <div className="mt-1">
                    <StatusBadge status={selected.status} />
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="reviewNote" className="mb-1.5 block text-sm font-medium text-slate-700">
                Review note <span className="font-normal text-slate-400">(required when rejecting)</span>
              </label>
              <textarea
                id="reviewNote"
                name="reviewNote"
                rows={2}
                maxLength={500}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder='e.g. "Photo is unclear / looks like a screenshot — please retake and replace."'
                disabled={reviewing}
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 disabled:bg-slate-50"
              />
              <div className="mt-1 text-right text-[11px] text-slate-400">{reviewNote.length}/500</div>
            </div>

            {reviewError && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
                <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
                <span>{reviewError}</span>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setReviewingId(null);
                  setReviewNote('');
                  setReviewError(null);
                }}
                disabled={reviewing}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={reviewing}
                onClick={(e) => void submitReview(e, 'REJECTED')}
              >
                <Icon name="x" size={16} />
                Reject — ask to replace photo
              </Button>
              <Button type="submit" loading={reviewing}>
                <Icon name="check" size={16} />
                Approve
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
