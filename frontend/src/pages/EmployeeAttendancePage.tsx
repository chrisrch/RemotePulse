import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/axios';
import { attendanceApi } from '../api/services';
import { PhotoImage } from '../components/PhotoImage';
import { Badge, type BadgeTone } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { DataTable, type Column } from '../components/ui/DataTable';
import { Icon } from '../components/ui/Icon';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { PhotoUpload } from '../components/ui/PhotoUpload';
import { StatCard } from '../components/ui/StatCard';
import { useToast } from '../components/ui/Toast';
import { useAuth } from '../context/AuthContext';
import type { Attendance, AttendanceStatus } from '../types';

function formatTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function wasUpdated(row: Attendance) {
  return new Date(row.updatedAt).getTime() > new Date(row.clockInAt).getTime();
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

interface EditModalProps {
  record: Attendance;
  onClose: () => void;
  onSaved: (updated: Attendance) => void;
}

function EditAttendanceModal({ record, onClose, onSaved }: EditModalProps) {
  const [note, setNote] = useState(record.note ?? '');
  const [dropPhoto, setDropPhoto] = useState<{ blob: Blob; name: string } | null>(null);
  const [photoKey, setPhotoKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A rejection can only be resolved by attaching a new proof photo.
  const hasChanges = Boolean(dropPhoto);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!dropPhoto) {
      setError('Attach a replacement proof photo first.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const updated = await attendanceApi.update(record.id, {
        note: note.trim(),
        photo: dropPhoto?.blob,
        fileName: dropPhoto?.name,
      });
      onSaved(updated);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update attendance'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title="Update Attendance"
      description="HRD rejected this proof. Replace the photo (and note if needed) so it can be reviewed again. The original clock-in time is kept."
      onClose={onClose}
      size="lg"
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {record.status === 'REJECTED' && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
            <div>
              <div className="font-semibold">HRD rejected this proof photo</div>
              <div className="mt-0.5">{record.reviewNote || 'Please replace the photo with a clear proof of work.'}</div>
              <div className="mt-1 text-xs text-rose-600">Replace the photo below — it will be sent back for review.</div>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-xs">
          <div>
            <div className="font-semibold uppercase tracking-wide text-slate-400">Clock-in (original)</div>
            <div className="mt-0.5 font-medium text-slate-800">{formatTime(record.clockInAt)}</div>
          </div>
          <div>
            <div className="font-semibold uppercase tracking-wide text-slate-400">Last updated</div>
            <div className="mt-0.5 font-medium text-slate-800">{formatTime(record.updatedAt)}</div>
          </div>
        </div>

        <div>
          <div className="mb-1.5 text-sm font-medium text-slate-700">Current proof photo</div>
          <PhotoImage path={record.photoPath} variant="full" className="block h-20 w-20 rounded-lg" />
        </div>

        <div>
          <div className="mb-1.5 text-sm font-medium text-slate-700">
            Replace photo <span className="font-normal text-rose-600">(required)</span>
          </div>
          <PhotoUpload
            key={photoKey}
            onCapture={(blob, name) => setDropPhoto({ blob, name })}
            disabled={saving}
          />
          {dropPhoto && (
            <button
              type="button"
              onClick={() => {
                setDropPhoto(null);
                setPhotoKey((k) => k + 1);
              }}
              disabled={saving}
              className="mt-2 text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-60"
            >
              Cancel photo replacement
            </button>
          )}
        </div>

        <div>
          <label htmlFor="edit-note" className="mb-1.5 block text-sm font-medium text-slate-700">
            Note
          </label>
          <textarea
            id="edit-note"
            rows={3}
            maxLength={500}
            placeholder="e.g. Working on sprint backlog from home"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={saving}
            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 disabled:bg-slate-50"
          />
          <div className="mt-1 text-right text-[11px] text-slate-400">{note.length}/500</div>
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
            <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" loading={saving} disabled={!hasChanges}>
            <Icon name="check" size={16} />
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function EmployeeAttendancePage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [photo, setPhoto] = useState<{ blob: Blob; name: string } | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [uploadKey, setUploadKey] = useState(0);

  const [rows, setRows] = useState<Attendance[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [limit] = useState(8);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [latest, setLatest] = useState<Attendance | null>(null);
  const [editing, setEditing] = useState<Attendance | null>(null);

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
        <div>
          <div className="flex items-center gap-1.5 text-slate-700">
            <Icon name="clock" size={14} className="text-slate-400" />
            {formatTime(row.clockInAt)}
          </div>
          {wasUpdated(row) && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
              <Badge tone="amber">Updated</Badge>
              <span>{formatTime(row.updatedAt)}</span>
            </div>
          )}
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
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <div className="space-y-1">
          <StatusBadge status={row.status} />
          {row.status === 'REJECTED' && row.reviewNote && (
            <div className="max-w-[220px] text-xs text-rose-600">
              HRD: {row.reviewNote}
            </div>
          )}
        </div>
      ),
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
          label="Latest status"
          value={latest ? STATUS_META[latest.status]?.label ?? 'Pending review' : '—'}
          hint={
            latest
              ? latest.status === 'REJECTED' && latest.reviewNote
                ? `Rejected: ${latest.reviewNote}`
                : formatTime(latest.clockInAt)
              : 'No attendance yet'
          }
          icon="clock"
          tone={latest?.status === 'REJECTED' ? 'slate' : latest?.status === 'APPROVED' ? 'emerald' : 'amber'}
        />
        <StatCard
          label="Today"
          value={new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
          hint="One attendance per working day"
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
              Attach or capture a proof-of-work photo. You can update the note or photo later from your history.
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
            <p className="text-sm text-slate-500">
              Your previously submitted clock-ins. Use Edit to change a note or replace the photo.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-500">
              From
              <Input
                type="date"
                className="!h-10 !w-full !py-1.5 sm:!h-9 sm:!w-auto"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-500">
              To
              <Input
                type="date"
                className="!h-10 !w-full !py-1.5 sm:!h-9 sm:!w-auto"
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
          actions={(r) =>
            r.status === 'REJECTED' ? (
              <Button size="sm" variant="secondary" onClick={() => setEditing(r)}>
                <Icon name="edit" size={14} />
                Replace photo
              </Button>
            ) : r.status === 'APPROVED' ? (
              <Button size="sm" variant="secondary" disabled title="Approved by HRD">
                <Icon name="check" size={14} />
                Approved
              </Button>
            ) : (
              <Button size="sm" variant="secondary" disabled title="Waiting for HRD review">
                <Icon name="clock" size={14} />
                In review
              </Button>
            )
          }
        />
      </section>

      {editing && (
        <EditAttendanceModal
          record={editing}
          onClose={() => setEditing(null)}
          onSaved={async (updated) => {
            setEditing(null);
            showToast('Attendance updated', 'success');
            await Promise.all([loadHistory(), loadLatest()]);
            setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
          }}
        />
      )}
    </div>
  );
}
