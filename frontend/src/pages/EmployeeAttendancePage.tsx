import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/axios';
import { attendanceApi } from '../api/services';
import { PhotoImage } from '../components/PhotoImage';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Icon } from '../components/ui/Icon';
import { Input } from '../components/ui/Input';
import { PageHeader } from '../components/ui/PageHeader';
import { PhotoUpload } from '../components/ui/PhotoUpload';
import { StatCard } from '../components/ui/StatCard';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';
import type { Attendance } from '../types';

function formatTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function EmployeeAttendancePage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  /* ------------------------------ clock-in ------------------------------ */
  const [photo, setPhoto] = useState<{ blob: Blob; name: string } | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [uploadKey, setUploadKey] = useState(0);

  /* ------------------------------ history ------------------------------- */
  const [rows, setRows] = useState<Attendance[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(8);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [latest, setLatest] = useState<Attendance | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await attendanceApi.myHistory({
        page,
        limit,
        from: from || undefined,
        to: to || undefined,
      });
      setRows(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load attendance history'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, from, to]);

  const loadLatest = useCallback(async () => {
    try {
      const data = await attendanceApi.myHistory({ page: 1, limit: 1 });
      setLatest(data.items[0] ?? null);
    } catch {
      /* non-critical */
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    void loadLatest();
  }, [loadLatest]);

  const submitAttendance = async (e: FormEvent) => {
    e.preventDefault();
    if (!photo) {
      setSubmitError('Please attach or capture a proof-of-work photo first.');
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    try {
      const created = await attendanceApi.clockIn({ photo: photo.blob, fileName: photo.name, note: note.trim() || undefined });
      showToast(`Clock-in recorded at ${new Date(created.clockInAt).toLocaleTimeString()}`, 'success');
      setPhoto(null);
      setNote('');
      setUploadKey((k) => k + 1);
      setPage(1);
      await Promise.all([loadHistory(), loadLatest()]);
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Failed to submit attendance'));
    } finally {
      setSubmitting(false);
    }
  };

  const columns: Column<Attendance>[] = [
    {
      key: 'date',
      header: 'Date',
      render: (row) => <span className="font-semibold text-slate-800">{row.date}</span>,
    },
    {
      key: 'clockInAt',
      header: 'Clock-in Time',
      render: (row) => (
        <div className="flex items-center gap-1.5 text-slate-700">
          <Icon name="clock" size={14} className="text-slate-400" />
          {formatTime(row.clockInAt)}
        </div>
      ),
    },
    {
      key: 'photoPath',
      header: 'Proof Photo',
      render: (row) => <PhotoImage path={row.photoPath} className="h-14 w-14" />,
    },
    {
      key: 'note',
      header: 'Note',
      render: (row) => row.note || <span className="text-slate-400">—</span>,
    },
  ];

  const hasFilters = Boolean(from || to);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="Employee Portal"
        title="WFH Attendance"
        description={`Welcome back, ${user?.fullName ?? 'there'}. Submit today's proof of work to clock in.`}
        actions={
          <Badge tone="emerald" dot>
            Employee account
          </Badge>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total clock-ins" value={total} hint="All submitted attendance" icon="check" tone="indigo" />
        <StatCard
          label="Last clock-in"
          value={latest ? new Date(latest.clockInAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '—'}
          hint={latest ? formatTime(latest.clockInAt) : 'No attendance yet'}
          icon="clock"
          tone="emerald"
        />
        <StatCard
          label="Today"
          value={new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
          hint="Server records exact UTC timestamp on submit"
          icon="calendar"
          tone="sky"
        />
      </div>

      {/* Clock-in card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-gradient-to-r from-indigo-50/70 via-white to-white px-6 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Icon name="clock" size={16} />
              </span>
              Clock In
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Attach or capture a proof-of-work photo. The timestamp is recorded by the server on submission.
            </p>
          </div>
          <div className="text-right text-xs text-slate-500">
            <div className="font-medium text-slate-700">{formatDay(new Date().toISOString())}</div>
            <div>{new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} local time</div>
          </div>
        </div>

        <form onSubmit={submitAttendance} className="space-y-5 px-6 py-5">
          <PhotoUpload key={uploadKey} onCapture={(blob, name) => setPhoto({ blob, name })} disabled={submitting} />

          <div>
            <label htmlFor="note" className="mb-1.5 block text-sm font-medium text-slate-700">
              Note <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="note"
              rows={2}
              maxLength={500}
              placeholder="e.g. Working on sprint backlog from home"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={submitting}
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 disabled:bg-slate-50"
            />
            <div className="mt-1 text-right text-[11px] text-slate-400">{note.length}/500</div>
          </div>

          {submitError && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
              <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" loading={submitting} disabled={!photo}>
              <Icon name="check" size={16} />
              {submitting ? 'Submitting…' : 'Submit Attendance'}
            </Button>
            {photo ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <Icon name="check" size={14} />
                Photo ready
              </span>
            ) : (
              <span className="text-xs text-slate-500">A photo is required before submitting.</span>
            )}
          </div>
        </form>
      </section>

      {/* History */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-slate-900">My Attendance History</h2>
            <p className="text-sm text-slate-500">Your previously submitted clock-ins.</p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-xs font-medium text-slate-500">
              From
              <Input
                type="date"
                className="mt-1 !h-10 !w-full !py-1.5 sm:!h-9 sm:!w-auto"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="text-xs font-medium text-slate-500">
              To
              <Input
                type="date"
                className="mt-1 !h-10 !w-full !py-1.5 sm:!h-9 sm:!w-auto"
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
                className="h-10 sm:h-8"
                onClick={() => {
                  setFrom('');
                  setTo('');
                  setPage(1);
                }}
              >
                Clear
              </Button>
            )}
          </div>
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
          emptyText="No attendance submitted yet"
          emptyIcon={<Icon name="clock" size={22} />}
        />
      </section>
    </div>
  );
}
