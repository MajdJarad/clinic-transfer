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

/** A surface: white, one hairline border, the lightest shadow. */
export function Card({ children, className = '', 'data-testid': testId }: { children: ReactNode; className?: string; 'data-testid'?: string }) {
  return (
    <div className={`rounded-2xl border border-border bg-surface shadow-card ${className}`} data-testid={testId}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-[15px] font-semibold text-fg">{children}</h2>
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
    primary: 'bg-brand-600 text-white shadow-sm hover:bg-brand-700',
    secondary: 'border border-border bg-surface text-fg shadow-sm hover:bg-surface2',
    danger: 'bg-red-600 text-white shadow-sm hover:bg-red-700',
    success: 'bg-emerald-600 text-white shadow-sm hover:bg-emerald-700',
    ghost: 'bg-transparent text-muted hover:bg-surface2 hover:text-fg',
  };
  // Phones get taller targets (44 / 40 px); the desktop stays compact.
  const sizes: Record<string, string> = {
    sm: 'h-8 px-3 text-[13px] max-md:h-10',
    md: 'h-9 px-3.5 text-[13.5px] max-md:h-11',
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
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
      <span className="mb-1.5 block text-[13px] font-medium text-fg">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

// A form control: a visible 3:1 edge, an accent border + ring on focus.
const fieldBase =
  'w-full rounded-lg border border-[var(--border-strong)] bg-surface px-3 text-sm text-fg outline-none transition placeholder:text-muted hover:border-fg/50 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/25 disabled:cursor-not-allowed disabled:opacity-60';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${fieldBase} h-9 max-md:h-11 ${props.className ?? ''}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${fieldBase} h-9 max-md:h-11 ${props.className ?? ''}`} />;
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
        className={`w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} max-h-[92dvh] overflow-y-auto rounded-t-2xl border border-border bg-surface pb-[env(safe-area-inset-bottom)] shadow-2xl sm:mt-10 sm:max-h-none sm:overflow-visible sm:rounded-2xl sm:pb-0`}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-border sm:hidden" aria-hidden />
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <h3 className="text-[15px] font-semibold text-fg">{title}</h3>
          <button
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-surface2 hover:text-fg max-md:h-10 max-md:w-10"
            aria-label={t('common.close')}
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

const statusColors: Record<string, string> = {
  green: 'bg-[var(--tint-sage)] text-emerald-800 dark:text-emerald-300',
  blue: 'bg-[var(--tint-sky)] text-sky-800 dark:text-sky-300',
  amber: 'bg-[var(--tint-butter)] text-amber-800 dark:text-amber-300',
  red: 'bg-[var(--tint-rose)] text-red-800 dark:text-red-300',
  slate: 'bg-surface2 text-muted',
  purple: 'bg-[var(--tint-lilac)] text-violet-800 dark:text-violet-300',
};

const statusTone: Record<string, keyof typeof statusColors> = {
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

/** A status: a small tinted tag with a dot. Colour only ever means something (done / under way / problem). */
export function StatusPill({ status, label }: { status: string; label: string }) {
  const tone = statusColors[statusTone[status] ?? 'slate'];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" aria-hidden />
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
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold leading-7 tracking-tight text-fg">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
