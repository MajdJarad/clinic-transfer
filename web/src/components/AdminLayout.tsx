import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import { EphemeralNotice } from './EphemeralNotice';
import { Icon } from './Icon';
import { Logo } from './Logo';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { useClinicName } from '../config';
import { useI18n } from '../i18n';
import { roleKeys } from '../labels';
import { watchTables } from '../lib/tableLabels';
import { LanguageSelect, ThemeToggle } from './Controls';
import { AlertsBanner } from '../features/alerts/AlertsBanner';
import { AlertsProvider, useAlerts } from '../features/alerts/AlertsProvider';

interface NavItem {
  to: string;
  key: string;
  icon: string;
  group: 'ops' | 'watch' | 'resources' | 'admin';
  adminOnly?: boolean;
  /** Shows the number of unclaimed driver alerts. */
  alertsBadge?: boolean;
}

/** Every screen, grouped the way people work: operations, monitoring, resources, administration. */
const NAV: NavItem[] = [
  { to: '/', key: 'nav.dashboard', icon: 'grid', group: 'ops' },
  { to: '/trips', key: 'nav.calendar', icon: 'calendar', group: 'ops' },
  { to: '/trips-list', key: 'nav.tripsList', icon: 'list', group: 'ops' },
  { to: '/map', key: 'nav.map', icon: 'map', group: 'ops' },
  { to: '/alerts', key: 'nav.alerts', icon: 'alert', group: 'watch', alertsBadge: true },
  { to: '/tracking', key: 'nav.tracking', icon: 'pin', group: 'watch' },
  { to: '/drivers', key: 'nav.drivers', icon: 'user', group: 'resources' },
  { to: '/vehicles', key: 'nav.vehicles', icon: 'car', group: 'resources' },
  { to: '/maintenance', key: 'nav.maintenance', icon: 'wrench', group: 'resources' },
  { to: '/admin', key: 'nav.admin', icon: 'shield', group: 'admin', adminOnly: true },
];

/** The four places a thumb reaches first on a phone; everything else is under "More". */
const TAB_BAR = ['/', '/trips', '/map', '/alerts'];
const GROUPS = ['ops', 'watch', 'resources', 'admin'] as const;

export function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AlertsProvider>
      <LayoutInner>{children}</LayoutInner>
    </AlertsProvider>
  );
}

function Badge({ className = '' }: { className?: string }) {
  const { openCount } = useAlerts();
  if (!openCount) return null;
  return (
    <span className={`grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1.5 text-[11px] font-semibold leading-none text-white ${className}`} data-testid="alerts-badge">
      {openCount}
    </span>
  );
}

/** The time now (24-hour). */
function Clock({ className = '' }: { className?: string }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span className={`tnum text-sm font-medium text-fg ${className}`} dir="ltr" data-testid="clock">
      {now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })}
    </span>
  );
}

function LayoutInner({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  useEffect(() => watchTables(), []); // tables become cards on a phone
  const clinicName = useClinicName(); // the admin's clinic name: shown under the logo and as the browser tab title
  const location = useLocation();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [location.pathname]);
  useEffect(() => {
    if (!more) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMore(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [more]);

  const items = NAV.filter((n) => !n.adminOnly || user?.role === 'ADMIN');
  const tabs = TAB_BAR.map((p) => items.find((i) => i.to === p)).filter((i): i is NavItem => !!i);
  const rest = items.filter((i) => !tabs.includes(i));
  const isHome = location.pathname === '/';
  // The map and the live-tracking screens run edge to edge inside the panel (nothing around them but the menu).
  const bleed = location.pathname === '/map' || location.pathname === '/tracking';
  const onRest = rest.some((i) => location.pathname.startsWith(i.to));
  const initial = user?.name?.charAt(0) ?? '?';

  const sideLink = (active: boolean) =>
    `group flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition ${
      active ? 'bg-fg/[0.07] font-semibold text-fg' : 'font-medium text-[var(--sidebar-fg)] hover:bg-fg/[0.05] hover:text-fg'
    }`;

  return (
    <div className="min-h-full">
      {/* ─── Computer: a quiet sidebar; the page itself sits in an inset panel ─── */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-60 flex-col px-3 pb-3 pt-5 lg:flex" data-testid="sidebar">
        <div className="px-2 pb-5" dir="ltr">
          <Logo className="h-6 w-auto" />
          <p className="mt-2 truncate text-xs text-muted" dir="auto" data-testid="clinic-name">
            {clinicName || t('nav.subtitle')}
          </p>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto" aria-label={clinicName || t('common.app')}>
          {GROUPS.map((g) => {
            const list = items.filter((i) => i.group === g);
            if (!list.length) return null;
            return (
              <div key={g} className="mb-5">
                <p className="px-2.5 pb-1 text-[11px] font-medium text-muted">{t(`nav.group.${g}`)}</p>
                <div className="space-y-0.5">
                  {list.map((item) => (
                    <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => sideLink(isActive)}>
                      {({ isActive }) => (
                        <>
                          <Icon name={item.icon} className={`h-[17px] w-[17px] ${isActive ? 'text-brand-600 dark:text-brand-300' : 'text-muted group-hover:text-fg'}`} />
                          <span className="truncate">{t(item.key)}</span>
                          {item.alertsBadge && <Badge className="ms-auto" />}
                        </>
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="space-y-2.5 border-t border-border pt-3">
          <div className="flex items-center gap-2 px-1">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-soft-fg">{initial}</span>
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-[13px] font-medium text-fg">{user?.name}</p>
              <p className="truncate text-xs text-muted">{user ? t(roleKeys[user.role]) : ''}</p>
            </div>
            <Clock />
          </div>
          <div className="flex items-center gap-1.5">
            <LanguageSelect compact className="min-w-0 flex-1" />
            <ThemeToggle compact />
            <button
              type="button"
              onClick={logout}
              className="h-8 shrink-0 whitespace-nowrap rounded-lg border border-border bg-surface px-3 text-[13px] font-medium text-fg transition hover:bg-surface2"
              data-testid="logout"
            >
              {t('common.logout')}
            </button>
          </div>
        </div>
      </aside>

      {/* ─── The page: an inset panel on a computer, the whole screen on a phone ─── */}
      <div className="lg:ps-[15.5rem] lg:pe-2 lg:py-2">
        <div className={`min-h-dvh bg-surface lg:min-h-[calc(100dvh-1rem)] lg:rounded-2xl lg:border lg:border-border lg:shadow-card ${bleed ? 'lg:overflow-hidden' : ''}`} data-testid="panel">
          {isHome && (
            <header className="flex h-12 items-center justify-between gap-3 border-b border-border px-4 lg:hidden">
              <div dir="ltr">
                <Logo className="h-6 w-auto" />
              </div>
              <Clock />
            </header>
          )}
          <AlertsBanner />
          <main
            className={bleed ? 'pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0' : 'p-4 pb-[calc(3.5rem+env(safe-area-inset-bottom)+1rem)] lg:p-6 lg:pb-6'}
            style={bleed ? ({ '--page-pad': '0px' } as CSSProperties) : undefined}
          >
            {!bleed && <EphemeralNotice />}
            {children}
          </main>
        </div>
      </div>

      {/* ─── Phone / tablet: a tab bar for the four main places, the rest under "More" ─── */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden" data-testid="tabbar" aria-label={t('common.app')}>
        {tabs.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `relative flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition ${isActive ? 'text-brand-600 dark:text-brand-300' : 'text-muted'}`
            }
          >
            <span className="relative">
              <Icon name={item.icon} className="h-[22px] w-[22px]" />
              {item.alertsBadge && <Badge className="absolute -end-3 -top-2 !h-4 !min-w-4 !px-1 !text-[10px]" />}
            </span>
            <span className="max-w-full truncate">{item.alertsBadge ? t(item.key) : t(`nav.short.${item.to}`)}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMore(true)}
          data-testid="tab-more"
          aria-haspopup="dialog"
          className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition ${onRest ? 'text-brand-600 dark:text-brand-300' : 'text-muted'}`}
        >
          <Icon name="dots" className="h-[22px] w-[22px]" />
          <span>{t('common.more')}</span>
        </button>
      </nav>

      {more && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setMore(false)} data-testid="more-sheet">
          <div className="absolute inset-0 bg-black/40" />
          <div
            className="absolute inset-x-0 bottom-0 max-h-[88dvh] overflow-y-auto rounded-t-2xl border-t border-border bg-surface pb-[calc(env(safe-area-inset-bottom)+0.75rem)]"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={t('common.more')}
          >
            <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-border" aria-hidden />
            <div className="flex items-center gap-3 px-5 pb-3 pt-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-soft text-[15px] font-semibold text-accent-soft-fg">{initial}</span>
              <div className="min-w-0 flex-1 leading-tight">
                <p className="truncate text-sm font-semibold text-fg">{user?.name}</p>
                <p className="truncate text-xs text-muted">
                  {user ? t(roleKeys[user.role]) : ''}
                  {clinicName ? ` · ${clinicName}` : ''}
                </p>
              </div>
            </div>

            <div className="mx-4 divide-y divide-border overflow-hidden rounded-xl border border-border">
              {rest.map((item) => (
                <NavLink key={item.to} to={item.to} className="flex min-h-12 items-center gap-3 px-4 text-sm font-medium text-fg active:bg-surface2">
                  <Icon name={item.icon} className="h-5 w-5 text-muted" />
                  <span className="flex-1">{t(item.key)}</span>
                  {item.alertsBadge && <Badge />}
                  <Icon name="chevron" className="h-4 w-4 text-muted rtl:-scale-x-100" />
                </NavLink>
              ))}
            </div>

            <div className="mx-4 mt-3 divide-y divide-border overflow-hidden rounded-xl border border-border">
              <div className="flex min-h-12 items-center justify-between gap-3 px-4">
                <span className="text-sm text-fg">{t('common.language')}</span>
                <LanguageSelect />
              </div>
              <div className="flex min-h-12 items-center justify-between gap-3 px-4">
                <span className="text-sm text-fg">{t('common.dark')} / {t('common.light')}</span>
                <ThemeToggle />
              </div>
              <button type="button" onClick={logout} className="flex min-h-12 w-full items-center px-4 text-start text-sm font-medium text-red-700 active:bg-surface2 dark:text-red-400" data-testid="logout-mobile">
                {t('common.logout')}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
