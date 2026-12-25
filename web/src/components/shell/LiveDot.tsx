import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n';
import { useAlerts } from '../../features/alerts/AlertsProvider';

/**
 * The small dot next to the logo: green while the app's data is arriving (the alerts poll every few seconds),
 * amber if the last answer is more than a minute old, grey if the server cannot be reached. Not decoration.
 */
export function LiveDot() {
  const { lastOkAt, failing } = useAlerts();
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(id);
  }, []);
  const state = failing || lastOkAt == null ? (lastOkAt == null && !failing ? 'stale' : 'off') : now - lastOkAt > 60_000 ? 'stale' : 'ok';
  const label = state === 'ok' ? t('live.ok') : state === 'stale' ? t('live.stale') : t('live.off');
  const color = state === 'ok' ? 'bg-[var(--st-done-dot)]' : state === 'stale' ? 'bg-[var(--st-warn-dot)]' : 'bg-[var(--st-scheduled-dot)]';
  return (
    <span className="inline-flex h-4 w-4 items-center justify-center" role="status" aria-label={label} title={label} data-testid="live-dot" data-state={state}>
      <span className={`h-1.5 w-1.5 rounded-full ${color}`} />
    </span>
  );
}
