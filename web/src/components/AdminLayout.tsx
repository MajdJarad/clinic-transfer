import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EphemeralNotice } from './EphemeralNotice';
import { Logo } from './Logo';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { useClinicName } from '../config';
import { useI18n } from '../i18n';
import { watchTables } from '../lib/tableLabels';
import { LanguageSelect, ThemeToggle } from './Controls';
import { AlertsBanner } from '../features/alerts/AlertsBanner';
import { AlertsProvider, useAlerts } from '../features/alerts/AlertsProvider';

interface NavItem {
  to: string;
  key: string;
  adminOnly?: boolean;
  /** Shows the number of unclaimed driver alerts. */
  alertsBadge?: boolean;
}

/** The tabs: names only, in the order people work: operations, watching, resources, administration. */
const NAV: NavItem[] = [
  { to: '/', key: 'nav.dashboard' },
  { to: '/trips', key: 'nav.calendar' },
  { to: '/trips-list', key: 'nav.tripsList' },
  { to: '/map', key: 'nav.map' },
  { to: '/alerts', key: 'nav.alerts', alertsBadge: true },
  { to: '/tracking', key: 'nav.tracking' },
  { to: '/drivers', key: 'nav.drivers' },
  { to: '/vehicles', key: 'nav.vehicles' },
  { to: '/maintenance', key: 'nav.maintenance' },
  { to: '/admin', key: 'nav.admin', adminOnly: true },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AlertsProvider>
      <LayoutInner>{children}</LayoutInner>
    </AlertsProvider>
  );
}

function Badge() {
  const { openCount } = useAlerts();
  if (!openCount) return null;
  return (
    <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1.5 text-[11px] font-semibold leading-none text-white" data-testid="alerts-badge">
      {openCount}
    </span>
  );
}

/** The time now (24-hour), at the end of the header. */
function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span className="hidden ps-1 text-sm font-semibold tabular-nums text-fg sm:block" dir="ltr" data-testid="clock">
      {now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })}
    </span>
  );
}

function LayoutInner({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  useEffect(() => watchTables(), []); // tables become cards on a phone
  const clinicName = useClinicName(); // the admin's clinic name: shown in the header and as the browser tab title
  const location = useLocation();
  const items = NAV.filter((n) => !n.adminOnly || user?.role === 'ADMIN');

  // The header's real height is shared with the full-height screens
  // (map, tracking, calendar) and the sticky alert banner through --nav-h.
  const navRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty('--nav-h', `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty('--nav-h');
    };
  }, []);

  // On a narrow screen the tabs scroll sideways: keep the current page's tab in view.
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    strip.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [location.pathname]);

  // A tab: plain text, the current page marked by a line under it (not a filled pill).
  const tabClass = (isActive: boolean) =>
    `relative flex h-11 shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-sm transition md:px-4 after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:transition ${
      isActive
        ? 'font-semibold text-fg after:bg-brand-600'
        : 'font-medium text-[var(--sidebar-fg)] after:bg-transparent hover:text-fg hover:after:bg-border'
    }`;

  return (
    <div className="min-h-full">
      {/* The header, two rows across the full width: who/where on top, the screens as tabs underneath. */}
      <nav ref={navRef} className="sticky top-0 z-40 border-b border-border bg-surface" data-testid="topnav" aria-label={clinicName || t('common.app')}>
        <div className="flex h-12 items-center gap-3 px-4 md:h-14 md:px-6">
          <div className="shrink-0" dir="ltr">
            <Logo className="h-6 w-auto md:h-7" />
          </div>
          <span className="hidden h-5 w-px shrink-0 bg-border sm:block" aria-hidden />
          <span className="hidden min-w-0 truncate text-sm text-muted sm:block" data-testid="clinic-name">
            {clinicName || t('nav.subtitle')}
          </span>
          <div className="ms-auto flex shrink-0 items-center gap-2">
            <LanguageSelect compact />
            <ThemeToggle compact />
            <span className="hidden max-w-[12rem] truncate text-sm text-muted lg:block">{user?.name}</span>
            <button
              type="button"
              onClick={logout}
              className="h-8 whitespace-nowrap rounded-lg border border-border px-3 text-sm font-medium text-fg transition hover:bg-surface2"
              data-testid="logout"
            >
              {t('common.logout')}
            </button>
            <Clock />
          </div>
        </div>
        <div ref={strip} className="no-scrollbar flex items-stretch overflow-x-auto px-2 md:px-4">
          {items.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => tabClass(isActive)}>
              {t(item.key)}
              {item.alertsBadge && <Badge />}
            </NavLink>
          ))}
        </div>
      </nav>

      <AlertsBanner />

      <main className="p-4 md:p-6">
        <EphemeralNotice />
        {children}
      </main>
    </div>
  );
}
