import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useI18n } from '../i18n';
import { useMapConfig } from '../config';
import { MapView, type MapPoint } from '../features/map/MapView';
import { Button, Card, EmptyState, PageHeader, StatusPill } from '../components/ui';
import { Icon } from '../components/Icon';
import { tripStatusKeys, tripTypeKeys } from '../labels';
import { addDays, startOfDay } from '../lib/date';
import type { DashboardSummary, TrackingDriver, Trip } from '../types';
import { WhatsAppModal } from '../components/WhatsAppModal';

/** One figure of the strip: a quiet label, the number big and tabular, a one-line note. */
function Stat({ label, value, sub, accent }: { label: string; value: number; sub: string; accent?: boolean }) {
  return (
    <div className="min-w-0 px-5 py-5 md:px-6">
      <p className="truncate text-[13px] font-medium text-muted">{label}</p>
      <p className={`tnum mt-1.5 text-4xl font-semibold leading-none md:text-[40px] ${accent ? 'text-[var(--accent)]' : 'text-fg'}`}>{value}</p>
      <p className="mt-2 truncate text-xs text-muted">{sub}</p>
    </div>
  );
}

const hotelOf = (tr: Trip) => (tr.type === 'AIRPORT_TO_HOTEL' || tr.type === 'CLINIC_TO_HOTEL' ? tr.destination : tr.origin);

export function Dashboard() {
  const { t, intl } = useI18n();
  const mapConfig = useMapConfig();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [drivers, setDrivers] = useState<TrackingDriver[]>([]);
  const [waTrip, setWaTrip] = useState<Trip | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const from = startOfDay(new Date());
    setLoading(true);
    Promise.all([api.dashboard(), api.trips.list({ from: from.toISOString(), to: addDays(from, 1).toISOString() }), api.drivers.live()])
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

  // The nearest trips: what is still to do comes first, by time; what is finished follows.
  const nearest = useMemo(() => {
    const open = trips.filter((x) => x.status !== 'COMPLETED' && x.status !== 'CANCELLED');
    const done = trips.filter((x) => x.status === 'COMPLETED' || x.status === 'CANCELLED');
    return [...open, ...done].slice(0, 8);
  }, [trips]);

  const inService = (summary?.vehicles.total ?? 0) - (summary?.vehicles.inMaintenance ?? 0);
  return (
    <div className="space-y-5">
      <PageHeader title={t('dashboard.title')} subtitle={t('dashboard.subtitle')} />

      {/* The figures: one strip with thin dividers, no cards inside cards. */}
      <div
        className="grid grid-cols-2 overflow-hidden rounded-2xl border border-border bg-surface max-lg:[&>*:nth-child(n+3)]:border-t max-lg:[&>*:nth-child(even)]:border-s lg:grid-cols-4 lg:[&>*+*]:border-s [&>*]:border-border"
        data-testid="stats"
      >
        <Stat label={t('dashboard.availableDrivers')} value={summary?.drivers.available ?? 0} sub={t('dashboard.ofTotal', { total: summary?.drivers.total ?? 0 })} />
        <Stat label={t('dashboard.todayTrips')} value={summary?.trips.today ?? 0} sub={t('dashboard.activeTrips', { count: summary?.trips.active ?? 0 })} accent />
        <Stat label={t('dashboard.vehiclesInService')} value={inService} sub={t('dashboard.inMaintenance', { count: summary?.vehicles.inMaintenance ?? 0 })} />
        <Stat label={t('dashboard.openMaintenance')} value={summary?.maintenance.open ?? 0} sub={t('dashboard.scheduledInProgress')} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,13fr)_minmax(0,7fr)]">
        <Card flat className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
            <h2 className="text-[15px] font-semibold text-fg">{t('dashboard.todayTripsList')}</h2>
            <Link to="/trips-list" className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent-soft-fg)] hover:underline">
              {t('common.viewAll')}
              <Icon name="chevron" className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          </div>
          {loading ? (
            <EmptyState text={t('common.loading')} />
          ) : nearest.length === 0 ? (
            <div className="px-5 py-14 text-center" data-testid="today-trips-empty">
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-surface2 text-muted">
                <Icon name="calendar" className="h-5 w-5" />
              </span>
              <p className="mt-3 text-sm font-medium text-fg">{t('dashboard.noTripsToday')}</p>
              <p className="mt-1 text-[13px] text-muted">{t('trips.emptyHint')}</p>
              <Link to="/trips-list" className="mt-4 inline-flex h-9 items-center rounded-lg border border-[var(--border-strong)] px-3.5 text-[13px] font-medium text-fg hover:bg-surface2">
                {t('trips.newTrip')}
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto" data-testid="today-trips">
              <table className="table-cards w-full text-start text-sm">
                <thead>
                  <tr>
                    <th>{t('trips.pickup')}</th>
                    <th>{t('trips.patient')}</th>
                    <th>{t('trips.hotel')}</th>
                    <th>{t('trips.driverVehicle')}</th>
                    <th>{t('trips.status')}</th>
                    <th>
                      <span className="sr-only">{t('trips.actions')}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {nearest.map((tr) => (
                    <tr key={tr.id}>
                      <td>
                        <span className="text-sm font-semibold text-fg tnum" dir="ltr">
                          {new Date(tr.scheduledAt).toLocaleTimeString(intl, { hour: '2-digit', minute: '2-digit', hour12: false })}
                        </span>
                      </td>
                      <td>
                        <span className="block font-medium text-fg">{tr.patientName}</span>
                        <span className="block text-xs text-muted">{t(tripTypeKeys[tr.type])}</span>
                      </td>
                      <td>
                        <span className="block max-w-[12rem] truncate text-[13px] text-fg" title={hotelOf(tr)}>
                          {hotelOf(tr)}
                        </span>
                      </td>
                      <td className="text-[13px] text-fg">{tr.driver?.user.name ?? <span className="text-[var(--manual-fg)]">{t('calendar.unassigned')}</span>}</td>
                      <td>
                        <StatusPill status={tr.status} label={t(tripStatusKeys[tr.status])} />
                      </td>
                      <td>
                        {tr.driver && tr.vehicle && (
                          <Button size="sm" variant="ghost" onClick={() => setWaTrip(tr)}>
                            {t('dashboard.notifyWa')}
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* A calm map: the cars at a glance, desaturated so the figures stay the focus. */}
        <Card flat className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
            <h2 className="text-[15px] font-semibold text-fg">{t('dashboard.liveTracking')}</h2>
            <Link to="/tracking" className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent-soft-fg)] hover:underline">
              {t('nav.tracking')}
              <Icon name="chevron" className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          </div>
          <div className="[filter:saturate(0.55)_contrast(0.96)]">
            <MapView points={points} height={360} center={mapConfig.defaultCenter} zoom={mapConfig.defaultZoom} />
          </div>
          {points.length === 0 && <p className="px-5 py-3 text-center text-xs text-muted">{t('dashboard.noLocations')}</p>}
        </Card>
      </div>

      <WhatsAppModal trip={waTrip} onClose={() => setWaTrip(null)} />
    </div>
  );
}
