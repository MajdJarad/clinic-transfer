import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent ${className}`}
    />
  );
}

/**
 * A board: white (dark teal), a 1px edge and a 2px ledge underneath, on the pale canvas.
 * `flat` drops the board (for a list that sits directly on the canvas).
 */
export function Card({
  children,
  className = '',
  flat = false,
  'data-testid': testId,
}: {
  children: ReactNode;
  className?: string;
  flat?: boolean;
  'data-testid'?: string;
}) {
  return (
    <div className={`${flat ? '' : 'rounded-2xl bg-surface shadow-card'} ${className}`} data-testid={testId}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-base font-bold text-fg">{children}</h2>
      {action}
    </div>
  );
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost' | 'success';
  size?: 'sm' | 'md';
  loading?: boolean;
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonProps) {
  const variants: Record<string, string> = {
    primary: 'bg-brand-600 text-white hover:bg-brand-700',
    secondary: 'border-[1.5px] border-fg bg-transparent text-fg hover:bg-fg hover:text-surface',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    success: 'bg-emerald-600 text-white hover:bg-emerald-700',
    ghost: 'bg-transparent text-muted hover:bg-surface2 hover:text-fg',
  };
  // Phones get taller targets (44 / 40 px); the desktop stays compact.
  const sizes: Record<string, string> = {
    sm: 'h-8 px-3 text-[13px] max-md:h-10',
    md: 'h-10 px-4 text-sm max-md:h-11',
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-semibold transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold text-fg">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

// A form control: a visible 3:1 edge, an accent border + ring on focus.
const fieldBase =
  'w-full rounded-xl border-[1.5px] border-[var(--border-strong)] bg-surface px-3.5 text-sm text-fg outline-none transition placeholder:text-muted hover:border-fg/50 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/25 disabled:cursor-not-allowed disabled:opacity-60';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${fieldBase} h-10 max-md:h-11 ${props.className ?? ''}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${fieldBase} h-10 max-md:h-11 ${props.className ?? ''}`} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${fieldBase} min-h-20 py-2 ${props.className ?? ''}`} />;
}

/**
 * A dialog: centred on a computer, a bottom sheet on a phone (thumb reach, room for the keyboard).
 * Esc closes it; a tap on the dim area closes it.
 */
export function Modal({
  open,
  title,
  onClose,
  children,
  wide,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const { t } = useI18n();
  // Esc closes the dialog.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  // Drawn on the page body: a dialog opened from inside a blurred / transformed bar (the driver's header) would
  // otherwise be sized and clipped by that bar instead of the screen.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/40 sm:items-start sm:p-4" onClick={onClose}>
      <div
        className={`w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} max-h-[92dvh] overflow-y-auto rounded-t-3xl bg-surface pb-[env(safe-area-inset-bottom)] shadow-2xl sm:mt-10 sm:max-h-none sm:overflow-hidden sm:rounded-3xl sm:pb-0`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="on-ink flex items-center justify-between gap-3 bg-hdr px-6 py-4 text-hdr-fg">
          <h3 className="text-lg font-bold">{title}</h3>
          <button
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full border border-[var(--hdr-line)] text-hdr-fg transition hover:bg-[var(--hdr-hover)] max-md:h-10 max-md:w-10"
            aria-label={t('common.close')}
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

// A status is a solid tag, like a line code on a sign: white on a deep colour (every pair is at least 5:1). The colour
// says what kind (done / under way / problem); the word says which.
const statusTags: Record<string, string> = {
  green: 'bg-emerald-700',
  blue: 'bg-sky-700',
  amber: 'bg-amber-700',
  red: 'bg-red-700',
  slate: 'bg-slate-600',
  purple: 'bg-violet-700',
};

const statusTone: Record<string, keyof typeof statusTags> = {
  SCHEDULED: 'slate',
  ASSIGNED: 'blue',
  EN_ROUTE: 'amber',
  ARRIVED: 'purple',
  PICKED_UP: 'purple',
  COMPLETED: 'green',
  CANCELLED: 'red',
  AVAILABLE: 'green',
  ON_TRIP: 'amber',
  OFFLINE: 'slate',
  ACTIVE: 'green',
  MAINTENANCE: 'amber',
  OUT_OF_SERVICE: 'red',
  IN_PROGRESS: 'amber',
  DONE: 'green',
};

/** A status tag. Colour only ever means something (done / under way / problem). */
export function StatusPill({ status, label }: { status: string; label: string }) {
  const tag = statusTags[statusTone[status] ?? 'slate'];
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-md px-2.5 py-[3px] text-xs font-semibold leading-5 text-white ${tag}`}>
      {label}
    </span>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <div className="py-12 text-center text-[13px] text-muted">{text}</div>;
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300" role="alert">
      {children}
    </p>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[26px] font-extrabold leading-9 tracking-tight text-fg lg:text-[32px] lg:leading-10">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
