import { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { useI18n } from '../i18n';
import { useMapConfig } from '../config';
import { MapView, type MapPoint } from '../features/map/MapView';
import { Button, Card, EmptyState, PageHeader, SectionTitle, StatusPill } from '../components/ui';
import { tripStatusKeys, tripTypeKeys } from '../labels';
import type { DashboardSummary, TrackingDriver, Trip } from '../types';
import { WhatsAppModal } from '../components/WhatsAppModal';

/** One figure of the strip: a quiet label, the number big and tabular, a one-line note. `live` lights it in signal yellow. */
function Stat({ label, value, sub, live }: { label: string; value: number; sub: string; live?: boolean }) {
  return (
    <div className="min-w-0 px-5 py-5 md:px-7 md:py-6">
      <p className="truncate text-[13px] font-medium text-hdr-muted">{label}</p>
      <p className={`tnum mt-1.5 text-[44px] font-extrabold leading-none tracking-tight md:text-[52px] ${live ? 'text-signal' : 'text-hdr-fg'}`}>{value}</p>
      <p className="mt-2 truncate text-xs text-hdr-muted">{sub}</p>
    </div>
  );
}

export function Dashboard() {
  const { t, intl } = useI18n();
  const mapConfig = useMapConfig();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [drivers, setDrivers] = useState<TrackingDriver[]>([]);
  const [waTrip, setWaTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const today = new Date().toISOString().slice(0, 10);
    setLoading(true);
    Promise.all([api.dashboard(), api.trips.list({ date: today }), api.drivers.live()])
      .then(([s, tr, d]) => {
        setSummary(s);
        setTrips(tr);
        setDrivers(d);
      })
      .finally(() => setLoading(false));
  }, []);

  const points = useMemo<MapPoint[]>(
    () =>
      drivers
        .filter((d) => d.lat != null && d.lng != null)
        .map((d) => ({
          id: d.id,
          lat: d.lat as number,
          lng: d.lng as number,
          title: d.name,
          subtitle: d.vehicle ? `${d.vehicle.make} ${d.vehicle.model} - ${d.vehicle.plate}` : undefined,
        })),
    [drivers],
  );

  const inService = (summary?.vehicles.total ?? 0) - (summary?.vehicles.inMaintenance ?? 0);
  return (
    <div className="space-y-6">
      <PageHeader title={t('dashboard.title')} subtitle={t('dashboard.subtitle')} />

      {/* The figures: one ink strip, the day's trips lit in signal yellow. */}
      <div
        className="on-ink grid grid-cols-2 overflow-hidden rounded-3xl bg-hdr [--logo-word:#fff] max-md:[&>*:nth-child(n+3)]:border-t max-md:[&>*:nth-child(even)]:border-s xl:grid-cols-4 xl:[&>*+*]:border-s [&>*]:border-[var(--hdr-line)]"
        data-testid="stats"
      >
        <Stat
          label={t('dashboard.availableDrivers')}
          value={summary?.drivers.available ?? 0}
          sub={t('dashboard.ofTotal', { total: summary?.drivers.total ?? 0 })}
        />
        <Stat
          label={t('dashboard.todayTrips')}
          value={summary?.trips.today ?? 0}
          sub={t('dashboard.activeTrips', { count: summary?.trips.active ?? 0 })}
          live
        />
        <Stat
          label={t('dashboard.vehiclesInService')}
          value={inService}
          sub={t('dashboard.inMaintenance', { count: summary?.vehicles.inMaintenance ?? 0 })}
        />
        <Stat
          label={t('dashboard.openMaintenance')}
          value={summary?.maintenance.open ?? 0}
          sub={t('dashboard.scheduledInProgress')}
        />
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {/* The departures board: time first, then who, then the status. */}
        <Card className="overflow-hidden">
          <div className="border-b-2 border-fg px-5 pb-3 pt-4">
            <h2 className="text-base font-bold text-fg">{t('dashboard.todayTripsList')}</h2>
          </div>
          {loading ? (
            <EmptyState text={t('common.loading')} />
          ) : trips.length === 0 ? (
            <EmptyState text={t('dashboard.noTripsToday')} />
          ) : (
            <ul className="divide-y divide-border" data-testid="today-trips">
              {trips.map((tr) => (
                <li key={tr.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 transition hover:bg-surface2">
                  <span className="tnum grid h-11 w-[5.5rem] shrink-0 place-items-center rounded-xl bg-hdr text-[15px] font-extrabold text-hdr-fg">
                    {new Date(tr.scheduledAt).toLocaleTimeString(intl, { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <div className="min-w-0 flex-1 basis-36">
                    <p className="truncate text-[15px] font-bold text-fg">{tr.patientName}</p>
                    <p className="truncate text-[13px] text-muted">
                      {t(tripTypeKeys[tr.type])} · {tr.driver?.user.name ?? '—'}
                    </p>
                  </div>
                  <StatusPill status={tr.status} label={t(tripStatusKeys[tr.status])} />
                  {tr.driver && tr.vehicle ? (
                    <Button size="sm" variant="secondary" onClick={() => setWaTrip(tr)}>
                      {t('dashboard.notifyWa')}
                    </Button>
                  ) : (
                    <span className="text-xs text-muted">{t('calendar.unassigned')}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5">
          <SectionTitle>{t('dashboard.liveTracking')}</SectionTitle>
          <MapView points={points} height={380} center={mapConfig.defaultCenter} zoom={mapConfig.defaultZoom} />
          {points.length === 0 && <p className="mt-3 text-center text-xs text-muted">{t('dashboard.noLocations')}</p>}
        </Card>
      </div>

      <WhatsAppModal trip={waTrip} onClose={() => setWaTrip(null)} />
    </div>
  );
}
