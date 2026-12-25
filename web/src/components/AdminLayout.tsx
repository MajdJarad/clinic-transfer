import { type CSSProperties, type ReactNode, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation } from 'react-router-dom';
import { EphemeralNotice } from './EphemeralNotice';
import { Logo } from './Logo';
import { Icon } from './Icon';
import { Menu, MenuItem, MenuSeparator, useDismiss } from './ui';
import { useAuth } from '../auth';
import { useClinicName } from '../config';
import { useI18n } from '../i18n';
import { watchTables } from '../lib/tableLabels';
import { LanguageSelect, ThemeToggle } from './Controls';
import { AlertsBanner } from '../features/alerts/AlertsBanner';
import { AlertsProvider, useAlerts } from '../features/alerts/AlertsProvider';
import { AlertsBell } from './shell/AlertsBell';
import { CommandPalette, type PaletteLink } from './shell/CommandPalette';
import { LiveDot } from './shell/LiveDot';

interface NavItem {
  to: string;
  key: string;
  icon: string;
  adminOnly?: boolean;
}

/** The capsule: three screens, then two groups that open as menus. The alerts live in the bell. */
const PRIMARY: NavItem[] = [
  { to: '/', key: 'nav.dashboard', icon: 'grid' },
  { to: '/trips-list', key: 'nav.trips', icon: 'list' },
  { to: '/trips', key: 'nav.calendar', icon: 'calendar' },
];
const GROUPS: { key: string; items: NavItem[] }[] = [
  {
    key: 'nav.group.mapsTracking',
    items: [
      { to: '/map', key: 'nav.map', icon: 'map' },
      { to: '/tracking', key: 'nav.tracking', icon: 'pin' },
    ],
  },
  {
    key: 'nav.group.fleetSystem',
    items: [
      { to: '/drivers', key: 'nav.drivers', icon: 'user' },
      { to: '/vehicles', key: 'nav.vehicles', icon: 'car' },
      { to: '/maintenance', key: 'nav.maintenance', icon: 'wrench' },
      { to: '/admin', key: 'nav.admin', icon: 'shield', adminOnly: true },
    ],
  },
];
/** The phone's bottom bar: four screens, the rest under "More". */
const TABS: NavItem[] = [
  { to: '/', key: 'nav.short./', icon: 'grid' },
  { to: '/trips-list', key: 'nav.trips', icon: 'list' },
  { to: '/trips', key: 'nav.short./trips', icon: 'calendar' },
  { to: '/map', key: 'nav.short./map', icon: 'map' },
];

export function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AlertsProvider>
      <LayoutInner>{children}</LayoutInner>
    </AlertsProvider>
  );
}

/** True on a computer-sized window (the top bar's full layout); false on a phone or tablet (compact bar + bottom bar). */
function useDesktop() {
  const q = '(min-width: 1024px)';
  const [on, setOn] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const f = () => setOn(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return on;
}

const pillBase = 'flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] transition';
const pillClass = (active: boolean) =>
  `${pillBase} ${active ? 'bg-surface font-semibold text-fg shadow-[0_0_0_1px_var(--border)]' : 'font-medium text-[var(--sidebar-fg)] hover:text-fg'}`;

function LayoutInner({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  useEffect(() => watchTables(), []); // tables become cards on a phone
  const clinicName = useClinicName(); // the admin's clinic name: shown in the header and as the browser tab title
  const location = useLocation();
  const isAdmin = user?.role === 'ADMIN';
  const groups = GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.adminOnly || isAdmin) }));
  const desktop = useDesktop();
  const [more, setMore] = useState(false);
  const [search, setSearch] = useState(false);
  // The map and the live-tracking screens run edge to edge under the top bar.
  const bleed = location.pathname === '/map' || location.pathname === '/tracking';

  // The top bar's real height is shared with the full-height screens (map, tracking, calendar) and the sticky alert
  // banner through --topbar-h (the phone's bottom bar is --bottom-h, and --nav-h is the two together).
  const barRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty('--topbar-h', `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => {
      ro.disconnect();
      document.documentElement.style.removeProperty('--topbar-h');
    };
  }, []);

  // Ctrl/Cmd+K (and "/" outside a text field) opens the search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName) || (e.target as HTMLElement)?.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setSearch((s) => !s);
      } else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setSearch(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  // A page change closes the "More" sheet.
  useEffect(() => setMore(false), [location.pathname]);

  const closeSearch = useCallback(() => setSearch(false), []);
  const pages = useMemo<PaletteLink[]>(
    () =>
      [...PRIMARY, ...groups.flatMap((g) => g.items), { to: '/alerts', key: 'nav.alerts', icon: 'bell' }].map((i) => ({ to: i.to, label: t(i.key), icon: i.icon })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, isAdmin],
  );
  const inGroup = (g: { items: NavItem[] }) => g.items.some((i) => i.to === location.pathname);

  return (
    <div className="min-h-full">
      {/* The top bar: glass, 60px on a computer (logo and live dot, the capsule, search / alerts / account), compact on a phone. */}
      <header
        ref={barRef}
        className="sticky top-0 z-40 border-b border-border bg-[var(--topbar-bg)] backdrop-blur-md"
        data-testid="topnav"
      >
        {/* Computer */}
        {desktop && (
        <div className="mx-auto grid h-[60px] grid-cols-[1fr_auto_1fr] items-center gap-4 px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="shrink-0" dir="ltr">
              <Logo className="h-6 w-auto" />
            </div>
            <LiveDot />
            <span className="hidden h-4 w-px shrink-0 bg-border xl:block" aria-hidden />
            <span className="hidden min-w-0 truncate text-[13px] text-muted xl:block" data-testid="clinic-name">
              {clinicName || t('nav.subtitle')}
            </span>
          </div>

          <nav aria-label={clinicName || t('common.app')} className="flex items-center gap-0.5 rounded-full border border-border bg-surface2 p-1" data-testid="nav-capsule">
            {PRIMARY.map((item) => (
              <NavLink key={item.to} to={item.to} end className={({ isActive }) => pillClass(isActive)}>
                {t(item.key)}
              </NavLink>
            ))}
            {groups.map((g) => (
              <Menu
                key={g.key}
                align="start"
                trigger={({ open, props }) => (
                  <button type="button" {...props} className={pillClass(inGroup(g) || open)} data-testid={`nav-group-${g.key}`}>
                    {t(g.key)}
                    <Icon name="down" className={`h-3.5 w-3.5 text-muted transition ${open ? 'rotate-180' : ''}`} />
                  </button>
                )}
              >
                {g.items.map((i) => (
                  <MenuItem key={i.to} to={i.to} icon={i.icon} active={location.pathname === i.to}>
                    {t(i.key)}
                  </MenuItem>
                ))}
              </Menu>
            ))}
          </nav>

          <div className="flex items-center justify-self-end gap-2">
            <button
              type="button"
              onClick={() => setSearch(true)}
              className="flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-[13px] text-muted transition hover:bg-surface2 hover:text-fg"
              aria-label={t('cmd.open')}
              data-testid="search-open"
            >
              <Icon name="search" className="h-4 w-4" />
              <span className="hidden 2xl:inline">{t('cmd.open')}</span>
              <kbd className="hidden rounded border border-border px-1.5 text-[11px] leading-5 xl:inline" dir="ltr">
                Ctrl K
              </kbd>
            </button>
            <AlertsBell />
            <ThemeToggle compact />
            <LanguageSelect compact />
            <Menu
              align="end"
              panelClassName="w-60"
              trigger={({ props }) => (
                <button
                  type="button"
                  {...props}
                  className="grid h-9 w-9 place-items-center rounded-full bg-accent-soft text-[13px] font-semibold text-accent-soft-fg transition hover:opacity-80"
                  aria-label={t('account.menu')}
                  title={user?.name}
                  data-testid="account-menu"
                >
                  {user?.name?.charAt(0) ?? '؟'}
                </button>
              )}
            >
              <div className="px-3 pb-1.5 pt-1">
                <p className="truncate text-[13px] font-semibold text-fg">{user?.name}</p>
                <p className="truncate text-xs text-muted" dir="ltr">
                  {user?.email}
                </p>
              </div>
              <MenuSeparator />
              <MenuItem onSelect={logout} icon="logout" data-testid="logout">
                {t('common.logout')}
              </MenuItem>
            </Menu>
          </div>
        </div>
        )}

        {/* Phone and tablet */}
        {!desktop && (
        <div className="flex h-[52px] items-center gap-2 px-4">
          <div className="shrink-0" dir="ltr">
            <Logo className="h-6 w-auto" />
          </div>
          <LiveDot />
          <div className="ms-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearch(true)}
              className="grid h-9 w-9 place-items-center rounded-lg border border-border bg-surface text-muted"
              aria-label={t('cmd.open')}
              data-testid="search-open-mobile"
            >
              <Icon name="search" className="h-[18px] w-[18px]" />
            </button>
            <AlertsBell />
          </div>
        </div>
        )}
      </header>

      <AlertsBanner />

      <main
        className={bleed ? 'pb-[var(--bottom-h)]' : 'p-4 pb-[calc(var(--bottom-h)+1rem)] md:p-6 md:pb-[calc(var(--bottom-h)+1.5rem)]'}
        style={bleed ? ({ '--page-pad': '0px' } as CSSProperties) : undefined}
      >
        {!bleed && <EphemeralNotice />}
        {children}
      </main>

      {/* Phone and tablet: the bottom bar */}
      {!desktop && (
      <nav
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-border bg-[var(--topbar-bg)] pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
        aria-label={clinicName || t('common.app')}
        data-testid="tabbar"
      >
        {TABS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end
            className={({ isActive }) =>
              `flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] transition ${isActive ? 'font-semibold text-[var(--accent-soft-fg)]' : 'font-medium text-muted'}`
            }
          >
            <Icon name={item.icon} className="h-[22px] w-[22px]" />
            <span className="max-w-full truncate px-1">{t(item.key)}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMore(true)}
          aria-haspopup="dialog"
          className="flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-muted"
          data-testid="tab-more"
        >
          <Icon name="dots" className="h-[22px] w-[22px]" />
          <span>{t('nav.more')}</span>
        </button>
      </nav>
      )}

      <MoreSheet open={more} onClose={() => setMore(false)} groups={groups} onLogout={logout} />
      <CommandPalette open={search} onClose={closeSearch} pages={pages} />
    </div>
  );
}

/** The phone's "More" sheet: every other screen, the theme, the language and sign-out. */
function MoreSheet({ open, onClose, groups, onLogout }: { open: boolean; onClose: () => void; groups: { key: string; items: NavItem[] }[]; onLogout: () => void }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const { openCount } = useAlerts();
  const box = useRef<HTMLDivElement>(null);
  useDismiss(open, onClose, box);
  if (!open) return null;
  const tabPaths = new Set(TABS.map((x) => x.to));
  const rest = [{ to: '/alerts', key: 'nav.alerts', icon: 'bell' }, ...groups.flatMap((g) => g.items)].filter((i) => !tabPaths.has(i.to));
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end bg-slate-950/45" data-testid="more-sheet-root">
      <div ref={box} className="max-h-[88dvh] w-full overflow-y-auto rounded-t-2xl border-t border-border bg-bg pb-[env(safe-area-inset-bottom)]" role="dialog" aria-modal="true" aria-label={t('nav.more')} data-testid="more-sheet">
        <div className="mx-auto mt-2 h-1 w-9 rounded-full bg-border" aria-hidden />
        <div className="flex items-center gap-3 px-5 pb-3 pt-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent-soft-fg">{user?.name?.charAt(0) ?? '؟'}</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-fg">{user?.name}</p>
            <p className="truncate text-xs text-muted" dir="ltr">
              {user?.email}
            </p>
          </div>
        </div>
        <ul className="mx-4 overflow-hidden rounded-xl border border-border bg-surface">
          {rest.map((i) => (
            <li key={i.to} className="border-b border-border last:border-0">
              <NavLink to={i.to} end className={({ isActive }) => `flex min-h-12 items-center gap-3 px-4 text-sm ${isActive ? 'font-semibold text-[var(--accent-soft-fg)]' : 'text-fg'}`}>
                <Icon name={i.icon} className="h-[18px] w-[18px] text-muted" />
                <span className="flex-1">{t(i.key)}</span>
                {i.to === '/alerts' && openCount > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-red-600 px-1.5 text-[11px] font-semibold text-white">{openCount}</span>}
                <Icon name="chevron" className="h-4 w-4 text-muted rtl:rotate-180" />
              </NavLink>
            </li>
          ))}
        </ul>
        <div className="mx-4 mt-3 overflow-hidden rounded-xl border border-border bg-surface">
          <div className="flex min-h-12 items-center justify-between gap-3 border-b border-border px-4">
            <span className="text-sm text-fg">{t('common.language')}</span>
            <LanguageSelect />
          </div>
          <div className="flex min-h-12 items-center justify-between gap-3 border-b border-border px-4">
            <span className="text-sm text-fg">
              {t('common.dark')} / {t('common.light')}
            </span>
            <ThemeToggle />
          </div>
          <button type="button" onClick={onLogout} className="flex min-h-12 w-full items-center gap-3 px-4 text-start text-sm font-medium text-red-700 dark:text-red-300" data-testid="logout">
            <Icon name="logout" className="h-[18px] w-[18px]" />
            {t('common.logout')}
          </button>
        </div>
        <div className="h-4" />
      </div>
    </div>,
    document.body,
  );
}
