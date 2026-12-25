import { useI18n } from '../i18n';
import { LOCALES, type Locale } from '../i18n/translations';
import { useTheme } from '../theme';

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
    </svg>
  );
}

/** One outlined square button; `compact` is the 32px form used inside the top bar, otherwise 36px (40px on a phone). */
export function ThemeToggle({ className = '', compact = false }: { className?: string; compact?: boolean }) {
  const { theme, toggle } = useTheme();
  const { t } = useI18n();
  const label = theme === 'dark' ? t('common.light') : t('common.dark');
  return (
    <button
      type="button"
      onClick={toggle}
      title={label}
      aria-label={label}
      className={`grid place-items-center rounded-lg border transition ${
        compact
          ? 'h-8 w-8 border-[var(--hdr-line)] bg-transparent text-hdr-fg hover:bg-[var(--hdr-hover)]'
          : 'h-9 w-9 border-[var(--border-strong)] bg-surface text-fg hover:bg-surface2 max-md:h-10 max-md:w-10'
      } ${className}`}
    >
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

export function LanguageSelect({ className = '', compact = false }: { className?: string; compact?: boolean }) {
  const { locale, setLocale, t } = useI18n();
  return (
    <select
      value={locale}
      onChange={(e) => setLocale(e.target.value as Locale)}
      aria-label={t('common.language')}
      className={`rounded-lg border text-sm outline-none transition focus:ring-2 ${
        compact
          ? 'h-8 border-[var(--hdr-line)] bg-transparent px-2 text-hdr-fg hover:bg-[var(--hdr-hover)] focus:border-signal focus:ring-signal/40 [&>option]:bg-surface [&>option]:text-fg'
          : 'h-9 border-[var(--border-strong)] bg-surface px-2.5 text-fg hover:bg-surface2 focus:border-brand-600 focus:ring-brand-600/25 max-md:h-10'
      } ${className}`}
    >
      {LOCALES.map((l) => (
        <option key={l.code} value={l.code}>
          {l.label}
        </option>
      ))}
    </select>
  );
}
