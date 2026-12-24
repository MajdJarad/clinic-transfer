import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react';
import { EphemeralNotice } from './EphemeralNotice';
import { Logo } from './Logo';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../auth';
import { useClinicName } from '../config';
import { useI18n } from '../i18n';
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

/** The menu: names only, in the order people work: operations, watching, resources, administration. */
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

function LayoutInner({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const clinicName = useClinicName(); // the admin's clinic name: shown on the home bar and as the browser tab title
  const location = useLocation();
  const items = NAV.filter((n) => !n.adminOnly || user?.role === 'ADMIN');
  // The clinic name / language / theme bar is only on the home page: every other screen gets the full height.
  const isHome = location.pathname === '/';

  // The menu's real height (one row, or two on a mid-size window) is shared with the full-height screens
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

  // On a phone the menu scrolls sideways: keep the current page's name in view.
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    strip.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [location.pathname]);

  const linkClass = (isActive: boolean) =>
    `flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[13.5px] font-medium transition md:px-2.5 md:py-2 md:text-[13.5px] lg:px-2.5 2xl:px-4 2xl:text-sm ${
      isActive ? 'bg-brand-600 text-white shadow-md' : 'text-[var(--sidebar-fg)] hover:bg-surface2'
    }`;

  return (
    <div className="min-h-full">
      {/* The menu: one frosted bar across the top, names only. On a phone it scrolls sideways. */}
      <nav ref={navRef} className="sticky top-0 z-40 px-3 pb-1 pt-3 md:px-6 md:pb-2 md:pt-4" data-testid="topnav" aria-label={clinicName || t('common.app')}>
        <div className="glass shadow-float flex h-12 items-center gap-1 rounded-full px-1.5 lg:h-auto lg:min-h-[3.75rem] lg:gap-2 lg:rounded-[30px] lg:px-3 lg:py-1.5 md:h-14">
          <div className="hidden shrink-0 ps-2 pe-1 lg:block" dir="ltr">
            <Logo className="h-7 w-auto" />
          </div>
          <div ref={strip} className="no-scrollbar flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto lg:flex-wrap lg:gap-0.5 lg:overflow-visible 2xl:gap-1">
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => linkClass(isActive)}>
                {t(item.key)}
                {item.alertsBadge && <Badge />}
              </NavLink>
            ))}
            {/* On a phone the sign-out is the last name in the strip; on a computer it is at the end of the bar. */}
            <button type="button" onClick={logout} className="shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[13.5px] font-medium text-muted transition hover:bg-surface2 hover:text-fg lg:hidden" data-testid="logout-mobile">
              {t('common.logout')}
            </button>
          </div>
          <div className="hidden shrink-0 items-center gap-1 ps-2 lg:flex">
            <span className="hidden max-w-[9rem] truncate text-sm text-muted 2xl:block">{user?.name}</span>
            <button type="button" onClick={logout} className="rounded-full px-3.5 py-2 text-sm font-medium text-muted transition hover:bg-surface2 hover:text-fg" data-testid="logout">
              {t('common.logout')}
            </button>
          </div>
        </div>
      </nav>

      {isHome && (
        <header className="flex h-14 items-center justify-between gap-3 px-4 md:px-6">
          <div className="lg:hidden" dir="ltr">
            <Logo className="h-7 w-auto" />
          </div>
          <div className="hidden text-sm text-muted lg:block">{clinicName || t('nav.subtitle')}</div>
          <div className="flex items-center gap-2">
            <LanguageSelect />
            <ThemeToggle />
          </div>
        </header>
      )}

      <AlertsBanner />

      <main className="p-4 md:p-6">
        <EphemeralNotice />
        {children}
      </main>
    </div>
  );
}
