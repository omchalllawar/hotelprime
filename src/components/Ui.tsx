import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, AlertTriangle, Info, X, AlertCircle, Upload, Trash2 } from 'lucide-react';
import { api } from '../lib/api.ts';

export type ToastKind = 'success' | 'error' | 'info';

export interface ToastMessage {
  id: number;
  kind: ToastKind;
  text: string;
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      className="no-print fixed right-4 bottom-4 z-[80] flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      role="status"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const Icon = t.kind === 'success' ? CheckCircle2 : t.kind === 'error' ? AlertCircle : Info;
        const borderClass =
          t.kind === 'success'
            ? 'border-emerald-500/40'
            : t.kind === 'error'
              ? 'border-red-500/40'
              : 'border-violet-500/40';
        const iconClass =
          t.kind === 'success'
            ? 'text-emerald-400'
            : t.kind === 'error'
              ? 'text-red-400'
              : 'text-violet-400';
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${borderClass} bg-[#0F1629]/95 backdrop-blur-md px-4 py-3 text-sm text-slate-100 shadow-2xl`}
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconClass}`} />
            <span className="flex-1 leading-snug">{t.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-slate-400 hover:text-white transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function Modal({
  open,
  title,
  subtitle,
  onClose,
  maxWidth = 'max-w-lg',
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative w-full ${maxWidth} rounded-2xl border border-slate-800 bg-[#0F1629] shadow-2xl my-auto max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-800/80 shrink-0">
          <div>
            <h2 className="text-lg font-semibold text-white tracking-tight">{title}</h2>
            {subtitle && <p className="text-xs text-slate-400 mt-1">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-slate-800/80 transition-colors"
            aria-label={`Close ${title}`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/**
 * Clean unboxed semantic status text (zero-pill discipline).
 * Conveys meaning with accessible label + subtle hue, never color alone.
 */
export function StatusLabel({ value }: { value: string }) {
  const key = value.toUpperCase();
  let tone = 'text-slate-300';
  if (['AVAILABLE', 'PAID', 'CHECKED_OUT', 'COMPLETED', 'INSPECTED', 'RESOLVED', 'CLOSED', 'APPROVED', 'ACTIVE', 'SERVED', 'PRESENT'].includes(key)) {
    tone = 'text-emerald-400';
  } else if (['OCCUPIED', 'CHECKED_IN', 'IN_PROGRESS', 'PREPARING', 'READY', 'CONFIRMED'].includes(key)) {
    tone = 'text-blue-400';
  } else if (['RESERVED', 'CLEANING', 'PENDING', 'PARTIAL', 'PLACED', 'HIGH', 'HALF_DAY'].includes(key)) {
    tone = 'text-amber-400';
  } else if (['MAINTENANCE', 'CANCELLED', 'UNPAID', 'REFUNDED', 'URGENT', 'CRITICAL', 'OPEN', 'REJECTED', 'SUSPENDED', 'ABSENT'].includes(key)) {
    tone = 'text-red-400';
  }
  const label = value
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return <span className={`text-xs font-medium whitespace-nowrap ${tone}`}>{label}</span>;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);
  if (failed || !src) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#0F1629] via-[#151E36] to-[#0A101F] text-slate-400 text-xs font-medium px-4 text-center ${className}`}
      >
        {fallbackTitle || alt}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function Avatar({
  src,
  name,
  size = 'sm',
}: {
  src?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const dims =
    size === 'lg' ? 'w-14 h-14 text-base' : size === 'md' ? 'w-10 h-10 text-xs' : 'w-8 h-8 text-[11px]';
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'G';

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dims} rounded-full object-cover border border-slate-700/80 shrink-0`}
      />
    );
  }

  return (
    <span
      aria-label={name}
      className={`${dims} rounded-full bg-violet-600/20 border border-violet-500/30 text-violet-200 font-semibold inline-flex items-center justify-center shrink-0`}
    >
      {initials}
    </span>
  );
}

export function ImageUploader({
  label,
  value,
  onChange,
  kind,
  shape = 'landscape',
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  kind: 'room' | 'customer';
  shape?: 'landscape' | 'avatar';
  placeholder?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setError('Please pick a JPG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setError('Image must be 3 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });
      const res = await api.post<{ url: string }>('/api/uploads/image', { dataUrl, kind });
      onChange(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className={labelClass}>{label}</label>
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 p-3 rounded-xl border border-slate-800 bg-[#0A101F]/70">
        {shape === 'avatar' ? (
          <Avatar src={value} name={placeholder || 'Guest'} size="lg" />
        ) : (
          <ResilientImage
            src={value}
            alt={label}
            className="w-24 h-16 rounded-lg object-cover border border-slate-700/80 shrink-0"
            fallbackTitle="No photo"
          />
        )}
        <div className="flex-1 min-w-0 w-full space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={handleFile}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => inputRef.current?.click()}
              className={`${btnSecondary} py-1.5 px-3 text-xs`}
            >
              <Upload className="w-3.5 h-3.5" />
              {uploading ? 'Uploading…' : value ? 'Change Photo' : 'Upload Photo'}
            </button>
            {value && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setError('');
                }}
                className={`${btnDanger} py-1.5 px-2.5`}
                aria-label={`Remove ${label.toLowerCase()}`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            )}
          </div>
          <input
            type="text"
            className={`${inputClass} py-1.5 text-xs`}
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setError('');
            }}
            placeholder="Or paste an image URL (https://... or /api/uploads/...)"
          />
          {error && <p className="text-[11px] text-red-400">{error}</p>}
        </div>
      </div>
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-800/80 mb-6">
      <div>
        <h1 className="text-2xl font-semibold text-white tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-slate-400 mt-1">{subtitle}</p>}
      </div>
      {action && <div className="flex items-center gap-2 shrink-0 flex-wrap">{action}</div>}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-14 px-6 border border-dashed border-slate-800 rounded-2xl bg-[#0A101F]/60">
      <AlertTriangle className="w-6 h-6 text-slate-500 mb-3" />
      <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      <p className="text-xs text-slate-400 mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3 py-4" aria-label="Loading data">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-10 rounded-lg bg-slate-800/40 animate-pulse"
        />
      ))}
    </div>
  );
}

export const inputClass =
  'w-full rounded-lg border border-slate-700/80 bg-[#0A101F] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-violet-500 focus:outline-none focus:ring-1 focus:ring-violet-500/40 transition-colors';

export const labelClass = 'block text-xs font-medium text-slate-300 mb-1.5';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-violet-600 hover:bg-violet-500 active:bg-violet-700 px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#0F1629] hover:bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50';

export const btnDanger =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 px-3 py-1.5 text-xs font-medium text-red-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer';

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  destructive = true,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} title={title} onClose={onClose} maxWidth="max-w-md">
      <div className="space-y-5">
        <p className="text-sm text-slate-300 leading-relaxed">{message}</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnSecondary} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                onClose();
              } finally {
                setBusy(false);
              }
            }}
            className={
              destructive
                ? 'inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 hover:bg-red-500 px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50'
                : btnPrimary
            }
          >
            {busy ? 'Working…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

