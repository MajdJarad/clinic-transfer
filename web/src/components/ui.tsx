import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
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

/** A card: white (dark slate), a 1px hairline edge, 12px corners, no shadow. `flat` drops the box. */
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
    <div className={`${flat ? '' : 'rounded-2xl border border-border bg-surface'} ${className}`} data-testid={testId}>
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
    primary: 'bg-accent text-on-accent hover:bg-[var(--accent-hover)]',
    secondary: 'border border-[var(--border-strong)] bg-surface text-fg hover:bg-surface2',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    success: 'bg-emerald-700 text-white hover:bg-emerald-800',
    ghost: 'bg-transparent text-muted hover:bg-surface2 hover:text-fg',
  };
  // Phones get taller targets (44 / 40 px); the desktop stays compact.
  const sizes: Record<string, string> = {
    sm: 'h-8 px-3 text-[13px] max-md:h-10',
    md: 'h-9 px-3.5 text-sm max-md:h-11',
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
  'w-full rounded-lg border border-[var(--border-strong)] bg-surface px-3 text-sm text-fg outline-none transition placeholder:text-muted hover:border-fg/50 focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/25 disabled:cursor-not-allowed disabled:opacity-60';

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${fieldBase} h-9 max-md:h-11 ${props.className ?? ''}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${fieldBase} h-9 max-md:h-11 ${props.className ?? ''}`} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...props} className={`${fieldBase} min-h-20 py-2 ${props.className ?? ''}`} />;
}

/** Closes on Escape and on a click outside `ref` (menus, popovers). */
export function useDismiss(open: boolean, onClose: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
    };
  }, [open, onClose, ref]);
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
  // Drawn on the page body: a dialog opened from inside a blurred / transformed bar (the glass top bar) would
  // otherwise be sized and clipped by that bar instead of the screen.
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center overflow-y-auto bg-slate-950/45 sm:items-start sm:p-4" onClick={onClose}>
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

/**
 * A slide-over editor: slides in from the physical left edge, full height on a phone. Esc, the dim area and the close
 * button dismiss it; focus moves into it and returns to where it came from.
 */
export function Drawer({
  open,
  title,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useI18n();
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    panel.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[60] bg-slate-950/40" onClick={onClose}>
      <div
        ref={panel}
        className="drawer-in absolute inset-y-0 left-0 flex w-full max-w-[440px] flex-col border-e border-border bg-surface shadow-[var(--sh-float)]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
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
        <div className="min-h-0 flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="border-t border-border px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

const MenuCtx = createContext<() => void>(() => {});

/**
 * A dropdown menu. `trigger` draws the button (spread `props` on it); the panel opens under it, closes on Escape, a click
 * outside, or choosing an item, and ArrowUp / ArrowDown move between the items.
 */
export function Menu({
  trigger,
  children,
  align = 'end',
  className = '',
  panelClassName = '',
}: {
  trigger: (s: { open: boolean; props: Record<string, unknown> }) => ReactNode;
  children: ReactNode;
  align?: 'start' | 'end';
  className?: string;
  panelClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, close, root);
  // Escape returns the focus to the trigger.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && root.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const items = () => Array.from(panel.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const list = items();
    if (!list.length) return;
    e.preventDefault();
    const i = list.indexOf(document.activeElement as HTMLElement);
    list[(i + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length].focus();
  };
  const props = {
    'aria-haspopup': 'menu',
    'aria-expanded': open,
    'aria-controls': open ? id : undefined,
    onClick: (e: React.MouseEvent) => {
      setOpen((o) => !o);
      if (e.detail === 0) setTimeout(() => items()[0]?.focus(), 0);
    },
  };
  return (
    <div ref={root} className={`relative ${className}`} onKeyDown={onKeyDown}>
      {trigger({ open, props })}
      {open && (
        <MenuCtx.Provider value={close}>
          <div
            ref={panel}
            id={id}
            role="menu"
            className={`absolute top-full z-50 mt-2 min-w-[12rem] rounded-xl border border-border bg-surface p-1.5 shadow-float ${
              align === 'end' ? 'end-0' : 'start-0'
            } ${panelClassName}`}
          >
            {children}
          </div>
        </MenuCtx.Provider>
      )}
    </div>
  );
}

const menuItemClass = (danger?: boolean, active?: boolean) =>
  `flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-start text-[13px] transition hover:bg-surface2 focus-visible:bg-surface2 ${
    danger ? 'text-red-700 dark:text-red-300' : active ? 'bg-accent-soft font-medium text-accent-soft-fg' : 'text-fg'
  }`;

/** One entry of a Menu: a button (`onSelect`) or a link (`to`). Choosing it closes the menu. */
export function MenuItem({
  children,
  onSelect,
  to,
  danger,
  active,
  icon,
  disabled,
  'data-testid': testId,
}: {
  children: ReactNode;
  onSelect?: () => void;
  to?: string;
  danger?: boolean;
  active?: boolean;
  icon?: string;
  disabled?: boolean;
  'data-testid'?: string;
}) {
  const close = useContext(MenuCtx);
  const inner = (
    <>
      {icon && <Icon name={icon} className="h-4 w-4 shrink-0 text-muted" />}
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </>
  );
  if (to) {
    return (
      <Link to={to} role="menuitem" className={menuItemClass(danger, active)} onClick={close} aria-current={active ? 'page' : undefined} data-testid={testId}>
        {inner}
      </Link>
    );
  }
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      className={`${menuItemClass(danger, active)} disabled:opacity-50`}
      onClick={() => {
        close();
        onSelect?.();
      }}
      data-testid={testId}
    >
      {inner}
    </button>
  );
}

/** A divider between groups inside a Menu. */
export function MenuSeparator() {
  return <div role="separator" className="my-1.5 h-px bg-border" />;
}

/** An on / off switch (for example "account is active"). Give it an accessible name with aria-label. */
export function Switch({
  checked,
  onChange,
  disabled,
  'aria-label': label,
  'data-testid': testId,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
  'aria-label': string;
  'data-testid'?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      data-testid={testId}
      className={`relative h-6 w-10 shrink-0 rounded-full border transition disabled:cursor-not-allowed disabled:opacity-50 ${
        checked ? 'border-[var(--accent)] bg-accent' : 'border-[var(--border-strong)] bg-surface2'
      }`}
    >
      <span
        className={`absolute top-0.5 h-4.5 w-4.5 rounded-full shadow-sm transition-all ${
          checked ? 'start-[1.15rem] bg-on-accent' : 'start-0.5 bg-[var(--border-strong)]'
        }`}
        style={{ width: '1.125rem', height: '1.125rem' }}
      />
    </button>
  );
}

// ── Status badges ──────────────────────────────────────────────────────────────
// A small tinted badge with a dot. The tint says what kind (assigned / waiting / planned / done / problem), the text
// says which; every pair is at least 5.4:1.
export type BadgeTone = 'assigned' | 'warn' | 'scheduled' | 'done' | 'alert' | 'manual';

const badgeTones: Record<BadgeTone, { cls: string; dot: string }> = {
  assigned: { cls: 'bg-[var(--st-assigned-bg)] text-[var(--st-assigned-fg)]', dot: 'bg-[var(--st-assigned-dot)]' },
  warn: { cls: 'bg-[var(--st-warn-bg)] text-[var(--st-warn-fg)]', dot: 'bg-[var(--st-warn-dot)]' },
  scheduled: { cls: 'bg-[var(--st-scheduled-bg)] text-[var(--st-scheduled-fg)]', dot: 'bg-[var(--st-scheduled-dot)]' },
  done: { cls: 'bg-[var(--st-done-bg)] text-[var(--st-done-fg)]', dot: 'bg-[var(--st-done-dot)]' },
  alert: { cls: 'bg-[var(--st-alert-bg)] text-[var(--st-alert-fg)]', dot: 'bg-[var(--st-alert-dot)]' },
  manual: { cls: 'bg-[var(--manual-bg)] text-[var(--manual-fg)]', dot: 'bg-[var(--manual-fg)]' },
};

export function Badge({ tone, children, dot = true, className = '' }: { tone: BadgeTone; children: ReactNode; dot?: boolean; className?: string }) {
  const t = badgeTones[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium leading-5 ${t.cls} ${className}`}>
      {dot && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${t.dot}`} aria-hidden />}
      {children}
    </span>
  );
}

const statusTone: Record<string, BadgeTone> = {
  SCHEDULED: 'scheduled',
  ASSIGNED: 'assigned',
  EN_ROUTE: 'warn',
  ARRIVED: 'assigned',
  PICKED_UP: 'assigned',
  COMPLETED: 'done',
  CANCELLED: 'alert',
  AVAILABLE: 'done',
  ON_TRIP: 'warn',
  OFFLINE: 'scheduled',
  ACTIVE: 'done',
  MAINTENANCE: 'warn',
  OUT_OF_SERVICE: 'alert',
  IN_PROGRESS: 'warn',
  DONE: 'done',
};

/** A status badge. Colour only ever means something (planned / assigned / waiting or under way / done / problem). */
export function StatusPill({ status, label }: { status: string; label: string }) {
  return <Badge tone={statusTone[status] ?? 'scheduled'}>{label}</Badge>;
}

/** "Saved ✓" next to a toolbar: shows only what the server really answered. */
export function SaveIndicator({ state, savedLabel, savingLabel, errorLabel }: { state: 'idle' | 'saving' | 'saved' | 'error'; savedLabel: string; savingLabel: string; errorLabel: string }) {
  return (
    <span className="inline-flex min-w-[5.5rem] items-center gap-1.5 text-xs text-muted" role="status" aria-live="polite" data-testid="save-indicator" data-state={state}>
      {state === 'saving' && (
        <>
          <Spinner className="h-3 w-3" />
          {savingLabel}
        </>
      )}
      {state === 'saved' && (
        <span className="inline-flex items-center gap-1 text-[var(--st-done-fg)]">
          <Icon name="check" className="h-3.5 w-3.5" />
          {savedLabel}
        </span>
      )}
      {state === 'error' && <span className="text-[var(--st-alert-fg)]">{errorLabel}</span>}
    </span>
  );
}

export function EmptyState({ text }: { text: string }) {
  return <div className="py-12 text-center text-[13px] text-muted">{text}</div>;
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p className="rounded-lg border border-[var(--st-alert-dot)]/30 bg-[var(--st-alert-bg)] px-3 py-2 text-[13px] text-[var(--st-alert-fg)]" role="alert">
      {children}
    </p>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold leading-8 tracking-tight text-fg md:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

