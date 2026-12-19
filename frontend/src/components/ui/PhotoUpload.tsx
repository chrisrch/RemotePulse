import { useEffect, useId, useRef, useState } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';

interface Props {
  onCapture: (blob: Blob, fileName: string) => void;
  disabled?: boolean;
}

type Mode = 'file' | 'webcam';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Proof-of-work photo input: drag & drop / choose a file OR capture via webcam.
 * Emits a single Blob (JPEG/PNG/WEBP) to the parent.
 */
export function PhotoUpload({ onCapture, disabled }: Props) {
  const inputId = useId();
  const [mode, setMode] = useState<Mode>('file');
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [camState, setCamState] = useState<'idle' | 'starting' | 'ready' | 'error'>('idle');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamState('idle');
  };

  useEffect(() => stopCamera, []);

  // revoke object URLs
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  /** Downscale + JPEG-compress client-side so uploads stay small on mobile data. */
  const compressImage = async (source: Blob, fileName: string): Promise<{ blob: Blob; name: string }> => {
    const MAX_DIM = 1280;
    const QUALITY = 0.75;
    if (typeof createImageBitmap !== 'function') return { blob: source, name: fileName };
    try {
      const bitmap = await createImageBitmap(source);
      const scale = Math.min(1, MAX_DIM / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
      bitmap.close?.();
      const compressed = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', QUALITY),
      );
      if (!compressed) return { blob: source, name: fileName };
      const baseName = fileName.replace(/\.[^.]+$/, '') || 'proof';
      return { blob: compressed, name: `${baseName}.jpg` };
    } catch {
      return { blob: source, name: fileName };
    }
  };

  const acceptBlob = (blob: Blob, name: string) => {
    setError(null);
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(blob);
    });
    onCapture(blob, name);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!ALLOWED.includes(file.type)) {
      setError('Only JPEG, PNG or WEBP images are allowed.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError('Max photo size is 5MB.');
      return;
    }
    const { blob, name } = await compressImage(file, file.name || 'proof.jpg');
    acceptBlob(blob, name);
  };

  const startCamera = async () => {
    setError(null);
    setCamState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamState('ready');
    } catch (e) {
      setCamState('error');
      setError(e instanceof Error ? `Camera unavailable: ${e.message}` : 'Camera unavailable');
    }
  };

  const capture = () => {
    const video = videoRef.current;
    if (!video) return;
    const MAX_DIM = 1280;
    const srcW = video.videoWidth || 640;
    const srcH = video.videoHeight || 480;
    const scale = Math.min(1, MAX_DIM / Math.max(srcW, srcH));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(srcW * scale);
    canvas.height = Math.round(srcH * scale);
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) acceptBlob(blob, `webcam-${Date.now()}.jpg`);
        stopCamera();
        setMode('file');
      },
      'image/jpeg',
      0.75,
    );
  };

  const switchMode = (next: Mode) => {
    stopCamera();
    setMode(next);
  };

  const clearPreview = () => {
    setPreview(null);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="space-y-3">
      {/* Mode toggle */}
      <div className="inline-flex rounded-lg bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => switchMode('file')}
          disabled={disabled}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
            mode === 'file' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Icon name="upload" size={14} />
          Upload File
        </button>
        <button
          type="button"
          onClick={() => switchMode('webcam')}
          disabled={disabled}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
            mode === 'webcam' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          <Icon name="camera" size={14} />
          Webcam
        </button>
      </div>

      {preview ? (
        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
          <img
            src={preview}
            alt="Proof preview"
            className="h-20 w-20 rounded-lg object-cover ring-1 ring-inset ring-emerald-200"
          />
          <div className="min-w-0 flex-1 text-xs text-slate-600">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800">
              <Icon name="check" size={14} className="text-emerald-600" />
              Photo attached
            </div>
            <div className="mt-0.5">Ready to submit as attendance proof.</div>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={clearPreview} disabled={disabled}>
            <Icon name="x" size={14} />
            Remove
          </Button>
        </div>
      ) : mode === 'file' ? (
        <div>
          <label
            htmlFor={inputId}
            onDragOver={(e) => {
              e.preventDefault();
              if (!disabled) setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (!disabled) void handleFile(e.dataTransfer.files?.[0]);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-7 text-center transition ${
              dragging
                ? 'border-indigo-400 bg-indigo-50/60'
                : 'border-slate-200 bg-slate-50/60 hover:border-indigo-300 hover:bg-indigo-50/40'
            } ${disabled ? 'pointer-events-none opacity-60' : ''}`}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-indigo-600 shadow-sm ring-1 ring-slate-200">
              <Icon name="upload" size={18} />
            </span>
            <span className="text-sm font-medium text-slate-700">
              <span className="text-indigo-600">Click to upload</span> or drag and drop
            </span>
            <span className="text-xs text-slate-500">JPEG, PNG or WEBP · max 5MB</span>
            <input
              id={inputId}
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={disabled}
              onChange={(e) => void handleFile(e.target.files?.[0])}
              className="sr-only"
            />
          </label>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative overflow-hidden rounded-xl bg-slate-900 ring-1 ring-slate-800">
            <video ref={videoRef} playsInline muted className="aspect-video w-full object-cover" />
            {camState !== 'ready' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-sm text-slate-300">
                <Icon name="camera" size={28} className="text-slate-500" />
                {camState === 'starting' ? 'Starting camera...' : 'Camera preview'}
              </div>
            )}
          </div>
          <div className="flex gap-2">
            {camState !== 'ready' ? (
              <Button type="button" size="sm" onClick={startCamera} loading={camState === 'starting'} disabled={disabled}>
                <Icon name="camera" size={14} />
                Start Camera
              </Button>
            ) : (
              <>
                <Button type="button" size="sm" onClick={capture} disabled={disabled}>
                  <Icon name="camera" size={14} />
                  Take Photo
                </Button>
                <Button type="button" size="sm" variant="secondary" onClick={stopCamera}>
                  Stop
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {error && (
        <p className="flex items-center gap-1.5 text-xs font-medium text-rose-600">
          <Icon name="alert" size={14} />
          {error}
        </p>
      )}
    </div>
  );
}
