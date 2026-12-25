import { useI18n } from '../../i18n';
import { useAlerts } from '../../features/alerts/AlertsProvider';
import { alertTypeLabel } from '../../features/alerts/labels';
import { ageLabel } from '../../features/tracking/freshness';
import { Icon } from '../Icon';
import { Menu, MenuItem, MenuSeparator } from '../ui';

/** The alerts bell: a counter of unclaimed alerts, and a list of the open ones. The alerts page is one click away. */
export function AlertsBell() {
  const { alerts, openCount } = useAlerts();
  const { t } = useI18n();
  const shown = alerts.slice(0, 5);
  return (
    <Menu
      align="end"
      panelClassName="w-[19rem] max-w-[calc(100vw-1.5rem)]"
      trigger={({ props }) => (
        <button
          type="button"
          {...props}
          aria-label={`${t('bell.title')}${openCount ? ` (${openCount})` : ''}`}
          title={t('bell.title')}
          className="relative grid h-9 w-9 place-items-center rounded-lg border border-border bg-surface text-muted transition hover:bg-surface2 hover:text-fg"
          data-testid="alerts-bell"
        >
          <Icon name="bell" className="h-[18px] w-[18px]" />
          {openCount > 0 && (
            <span
              className="absolute -end-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-600 px-1 text-[10px] font-semibold leading-none text-white"
              data-testid="alerts-badge"
            >
              {openCount}
            </span>
          )}
        </button>
      )}
    >
      <p className="px-3 pb-1 pt-1.5 text-xs font-medium text-muted">{t('bell.title')}</p>
      {shown.length === 0 && <p className="px-3 py-4 text-center text-[13px] text-muted">{t('bell.none')}</p>}
      {shown.map((a) => (
        <MenuItem key={a.id} to="/alerts" icon="alert">
          <span className="block truncate text-[13px] font-medium">
            {alertTypeLabel(a.type)} · {a.driver.name}
          </span>
          <span className="block truncate text-xs text-muted">{ageLabel((Date.now() - new Date(a.createdAt).getTime()) / 1000)}</span>
        </MenuItem>
      ))}
      <MenuSeparator />
      <MenuItem to="/alerts">{t('bell.all')}</MenuItem>
    </Menu>
  );
}
