import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useI18n } from '../i18n';
import { tripStatusKeys, tripTypeKeys } from '../labels';
import { addDays, startOfDay } from '../lib/date';
import { Badge, Button, Card, EmptyState, ErrorText, Input, Menu, MenuItem, MenuSeparator, PageHeader, SaveIndicator, Select, StatusPill } from '../components/ui';
import { Icon } from '../components/Icon';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TripFormModal } from '../components/trips/TripFormModal';
import { TripDetailModal } from '../components/trips/TripDetailModal';
import { WhatsAppModal } from '../components/WhatsAppModal';
import { copyText } from '../features/map/clipboard';
import type { Driver, Trip, TripStatus, TripType } from '../types';

const TRIP_STATUSES: TripStatus[] = ['SCHEDULED', 'ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'PICKED_UP', 'COMPLETED', 'CANCELLED'];
type Range = 'all' | 'today' | 'tomorrow' | 'unassigned' | 'date';
const RANGES: { key: Range; label: string }[] = [
  { key: 'today', label: 'trips.filter.today' },
  { key: 'tomorrow', label: 'trips.filter.tomorrow' },
  { key: 'unassigned', label: 'trips.filter.unassigned' },
  { key: 'all', label: 'trips.filter.all' },
];
const isClosed = (s: TripStatus) => s === 'COMPLETED' || s === 'CANCELLED';
/** The hotel is the end of the trip that is not the airport or the clinic: where the patient is picked up or dropped. */
const hotelOf = (tr: Trip) => (tr.type === 'AIRPORT_TO_HOTEL' || tr.type === 'CLINIC_TO_HOTEL' ? tr.destination : tr.origin);
const toLocalValue = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export function Trips() {
  const { t, intl } = useI18n();
  const [params, setParams] = useSearchParams();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [range, setRange] = useState<Range>('today');
  const [date, setDate] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState(params.get('q') ?? '');
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [detailTrip, setDetailTrip] = useState<Trip | null>(null);
  const [waTrip, setWaTrip] = useState<Trip | null>(null);
  const [cancelTrip, setCancelTrip] = useState<Trip | null>(null);
  const [error, setError] = useState('');
  const [save, setSave] = useState<SaveState>('idle');
  const saveTimer = useRef(0);

  // The command palette opens this page with ?q=...: show everything that matches, whatever day it is on.
  useEffect(() => {
    const incoming = params.get('q');
    if (incoming != null) {
      setQ(incoming);
      setRange('all');
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const load = () => {
    setLoading(true);
    const p: Record<string, string> = {};
    if (range === 'today' || range === 'tomorrow') {
      const from = addDays(startOfDay(new Date()), range === 'today' ? 0 : 1);
      p.from = from.toISOString();
      p.to = addDays(from, 1).toISOString();
    } else if (range === 'date' && date) {
      p.date = date;
    }
    if (status) p.status = status;
    api.trips
      .list(p)
      .then(setTrips)
      .catch((e) => setError(e instanceof Error ? e.message : t('common.error')))
      .finally(() => setLoading(false));
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [range, date, status]);
  useEffect(() => {
    api.drivers.list().then(setDrivers);
  }, []);
  useEffect(() => () => window.clearTimeout(saveTimer.current), []);

  const defaultStart = useMemo(() => new Date(), [formOpen]);

  /** Runs one change and tells the truth about it: "saved" appears only after the server has answered. */
  const track = async <T,>(work: () => Promise<T>): Promise<T | undefined> => {
    window.clearTimeout(saveTimer.current);
    setSave('saving');
    setError('');
    try {
      const out = await work();
      setSave('saved');
      saveTimer.current = window.setTimeout(() => setSave('idle'), 2500);
      return out;
    } catch (e) {
      setSave('error');
      setError(e instanceof Error ? e.message : t('trips.saveError'));
      saveTimer.current = window.setTimeout(() => setSave('idle'), 6000);
      return undefined;
    }
  };
  const replace = (next: Trip) => setTrips((list) => list.map((x) => (x.id === next.id ? next : x)));

  const assign = async (tr: Trip, driverId: string) => {
    const next = await track(() => api.trips.assign(tr.id, driverId || null));
    if (next) replace(next);
    else setTrips((list) => [...list]); // the select snaps back to the stored driver
  };

  const setTime = async (tr: Trip, hhmm: string) => {
    if (!/^\d{2}:\d{2}$/.test(hhmm) || hhmm === toLocalValue(new Date(tr.scheduledAt))) return;
    const start = new Date(tr.scheduledAt);
    const [h, m] = hhmm.split(':').map(Number);
    const moved = new Date(start);
    moved.setHours(h, m, 0, 0);
    const body: Record<string, unknown> = { scheduledAt: moved.toISOString() };
    if (tr.endAt) body.endAt = new Date(new Date(tr.endAt).getTime() + (moved.getTime() - start.getTime())).toISOString();
    const next = await track(() => api.trips.update(tr.id, body));
    if (next) replace(next);
  };

  const changeStatus = async (trip: Trip, newStatus: TripStatus) => {
    await api.trips.setStatus(trip.id, newStatus);
    setDetailTrip(null);
    load();
  };
  const remove = async (trip: Trip) => {
    await api.trips.delete(trip.id);
    setDetailTrip(null);
    load();
  };
  const cancel = async (trip: Trip) => {
    await api.trips.cancel(trip.id);
    setDetailTrip(null);
    load();
  };
  const confirmCancel = async () => {
    if (!cancelTrip) return;
    const next = await track(() => api.trips.cancel(cancelTrip.id));
    setCancelTrip(null);
    if (next) replace(next);
  };

  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return trips.filter((tr) => {
      if (range === 'unassigned' && (tr.driverId || isClosed(tr.status))) return false;
      if (!n) return true;
      return `${tr.patientName} ${tr.patientPhone} ${tr.origin} ${tr.destination} ${tr.driver?.user.name ?? ''} ${tr.vehicle?.plate ?? ''}`.toLowerCase().includes(n);
    });
  }, [trips, q, range]);

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('trips.title')}
        subtitle={t('trips.subtitle')}
        action={
          <div className="flex items-center gap-3">
            <SaveIndicator state={save} savedLabel={t('trips.saved')} savingLabel={t('trips.saving')} errorLabel={t('trips.saveError')} />
            <Button
              onClick={() => {
                setEditingTrip(null);
                setFormOpen(true);
              }}
              data-testid="new-trip"
            >
              <Icon name="plus" className="h-4 w-4" />
              {t('trips.newTrip')}
            </Button>
          </div>
        }
      />

      {/* Toolbar: quick filters, instant search, status, an exact day, and the real save state */}
      <div className="flex flex-wrap items-center gap-2" role="toolbar" aria-label={t('trips.title')}>
        <div className="inline-flex rounded-lg border border-border bg-surface2 p-0.5" role="group">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRange(r.key)}
              aria-pressed={range === r.key}
              className={`h-8 rounded-md px-3 text-[13px] transition max-md:h-10 ${range === r.key ? 'bg-surface font-semibold text-fg shadow-[0_0_0_1px_var(--border)]' : 'font-medium text-muted hover:text-fg'}`}
              data-testid={`trips-range-${r.key}`}
            >
              {t(r.label)}
            </button>
          ))}
        </div>
        <div className="relative min-w-[12rem] flex-1 md:max-w-sm">
          <Icon name="search" className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('trips.search')} aria-label={t('trips.search')} className="ps-9" data-testid="trips-search" />
        </div>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('trips.status')} className="!w-auto max-md:!w-full" data-testid="trips-status">
          <option value="">{t('trips.status')}: {t('trips.all')}</option>
          {TRIP_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(tripStatusKeys[s])}
            </option>
          ))}
        </Select>
        <Input
          type="date"
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            setRange(e.target.value ? 'date' : 'all');
          }}
          aria-label={t('trips.date')}
          className="!w-auto max-md:!w-full"
          data-testid="trips-date"
        />
      </div>

      <ErrorText>{error}</ErrorText>

      <Card flat className="overflow-hidden">
        {loading ? (
          <EmptyState text={t('common.loading')} />
        ) : rows.length === 0 ? (
          <div className="py-14 text-center">
            <Icon name="list" className="mx-auto h-8 w-8 text-border-strong" />
            <p className="mt-3 text-sm font-medium text-fg">{trips.length ? t('trips.emptyFiltered') : t('trips.empty')}</p>
            <p className="mt-1 text-[13px] text-muted">{t('trips.emptyHint')}</p>
          </div>
        ) : (
          <div className="overflow-auto md:max-h-[calc(100dvh-var(--topbar-h)-16rem)]">
            <table className="table-cards w-full text-start text-sm" data-testid="trips-table">
              <thead>
                <tr>
                  <th className="sticky top-0 z-10 bg-surface2">{t('trips.patient')}</th>
                  <th className="sticky top-0 z-10 bg-surface2">{t('trips.hotel')}</th>
                  <th className="sticky top-0 z-10 bg-surface2">{t('trips.pickup')}</th>
                  <th className="sticky top-0 z-10 bg-surface2 md:max-xl:hidden">{t('trips.route')}</th>
                  <th className="sticky top-0 z-10 bg-surface2">{t('trips.driverVehicle')}</th>
                  <th className="sticky top-0 z-10 bg-surface2">{t('trips.status')}</th>
                  <th className="sticky top-0 z-10 w-10 bg-surface2">
                    <span className="sr-only">{t('trips.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((tr) => (
                  <TripRow
                    key={tr.id}
                    tr={tr}
                    drivers={drivers}
                    intl={intl}
                    onOpen={() => setDetailTrip(tr)}
                    onEdit={() => {
                      setEditingTrip(tr);
                      setFormOpen(true);
                    }}
                    onWhatsApp={() => setWaTrip(tr)}
                    onCancel={() => setCancelTrip(tr)}
                    onAssign={(id) => assign(tr, id)}
                    onTime={(v) => setTime(tr, v)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <TripFormModal open={formOpen} onClose={() => setFormOpen(false)} onSaved={load} drivers={drivers} trip={editingTrip} defaultStart={defaultStart} />

      <TripDetailModal
        trip={detailTrip}
        onClose={() => setDetailTrip(null)}
        onEdit={(tr) => {
          setDetailTrip(null);
          setEditingTrip(tr);
          setFormOpen(true);
        }}
        onAssign={(tr) => {
          setDetailTrip(null);
          setEditingTrip(tr);
          setFormOpen(true);
        }}
        onWhatsApp={(tr) => {
          setDetailTrip(null);
          setWaTrip(tr);
        }}
        onStatus={changeStatus}
        onCancel={cancel}
        onDelete={remove}
      />

      <ConfirmDialog
        open={!!cancelTrip}
        title={t('trips.cancelTitle')}
        message={
          <p>
            {t('trips.cancelBody')} <strong>{cancelTrip?.patientName}</strong>؟
          </p>
        }
        confirmLabel={t('trips.cancelConfirm')}
        cancelLabel={t('trips.keep')}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTrip(null)}
      />

      <WhatsAppModal trip={waTrip} onClose={() => setWaTrip(null)} />
    </div>
  );
}

function TripRow({
  tr,
  drivers,
  intl,
  onOpen,
  onEdit,
  onWhatsApp,
  onCancel,
  onAssign,
  onTime,
}: {
  tr: Trip;
  drivers: Driver[];
  intl: string;
  onOpen: () => void;
  onEdit: () => void;
  onWhatsApp: () => void;
  onCancel: () => void;
  onAssign: (driverId: string) => void;
  onTime: (hhmm: string) => void;
}) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const closed = isClosed(tr.status);
  const start = new Date(tr.scheduledAt);
  const hotel = hotelOf(tr);

  const copy = async () => {
    if (await copyText(tr.patientPhone)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };
  const commit = (v: string) => {
    setEditing(false);
    onTime(v);
  };

  return (
    <tr data-testid="trip-row">
      <td>
        <button type="button" onClick={onOpen} className={`block text-start text-sm font-semibold hover:underline ${closed ? 'text-muted' : 'text-fg'}`}>
          {tr.patientName}
        </button>
        <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted">
          <span className="tnum" dir="ltr">
            {tr.patientPhone}
          </span>
          <button
            type="button"
            onClick={copy}
            className="grid h-6 w-6 place-items-center rounded-md text-muted transition hover:bg-surface2 hover:text-fg"
            aria-label={copied ? t('trips.copied') : t('trips.copyPhone')}
            title={copied ? t('trips.copied') : t('trips.copyPhone')}
          >
            <Icon name={copied ? 'check' : 'copy'} className="h-3.5 w-3.5" />
          </button>
        </span>
      </td>
      <td>
        <span className="inline-flex max-w-[14rem] items-center gap-1.5 text-[13px] text-fg" title={hotel}>
          <Icon name="building" className="h-4 w-4 shrink-0 text-muted" />
          <span className="truncate">{hotel}</span>
        </span>
        {/* on a tablet the route column is folded in here */}
        <span className="mt-1 hidden md:max-xl:block">
          <RouteBadge type={tr.type} label={t(tripTypeKeys[tr.type])} />
        </span>
      </td>
      <td>
        {editing && !closed ? (
          <input
            type="time"
            autoFocus
            defaultValue={toLocalValue(start)}
            onBlur={(e) => commit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit((e.target as HTMLInputElement).value);
              else if (e.key === 'Escape') setEditing(false);
            }}
            aria-label={t('trips.editTime')}
            className="h-8 w-28 rounded-lg border border-[var(--accent)] bg-surface px-2 text-sm text-fg outline-none ring-2 ring-[var(--accent)]/25"
            dir="ltr"
          />
        ) : (
          <button
            type="button"
            disabled={closed}
            onClick={() => setEditing(true)}
            className="group inline-flex flex-col items-start rounded-md px-1 py-0.5 text-start enabled:hover:bg-surface2 disabled:cursor-default"
            title={closed ? undefined : t('trips.editTime')}
            aria-label={`${t('trips.editTime')}: ${start.toLocaleTimeString(intl, { hour: '2-digit', minute: '2-digit', hour12: false })}`}
            data-testid="trip-time"
          >
            <span className="text-sm font-semibold text-fg tnum" dir="ltr">
              {start.toLocaleTimeString(intl, { hour: '2-digit', minute: '2-digit', hour12: false })}
            </span>
            <span className="text-xs text-muted tnum" dir="ltr">
              {String(start.getDate()).padStart(2, '0')}/{String(start.getMonth() + 1).padStart(2, '0')}
            </span>
          </button>
        )}
      </td>
      <td className="md:max-xl:hidden">
        <RouteBadge type={tr.type} label={t(tripTypeKeys[tr.type])} />
      </td>
      <td>
        {closed ? (
          <span className="text-[13px] text-muted">{tr.driver ? tr.driver.user.name : '—'}</span>
        ) : (
          <div className="flex flex-col gap-0.5">
            <select
              value={tr.driverId ?? ''}
              onChange={(e) => onAssign(e.target.value)}
              aria-label={`${t('trips.driverVehicle')}: ${tr.patientName}`}
              className={`h-8 w-full min-w-[10.5rem] max-w-[13rem] rounded-lg border bg-surface px-2 text-[13px] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/25 max-md:h-10 max-md:max-w-none ${tr.driverId ? 'border-border text-fg hover:bg-surface2' : 'border-[var(--manual-fg)]/50 bg-[var(--manual-bg)] text-[var(--manual-fg)]'}`}
              data-testid="trip-driver"
            >
              <option value="">{t('calendar.unassigned')}</option>
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.user.name}
                  {d.vehicle ? ` · ${d.vehicle.plate}` : ` ${t('assign.noVehicle')}`}
                </option>
              ))}
            </select>
            {tr.vehicle && (
              <span className="px-1 text-xs text-muted tnum">
                {tr.vehicle.make} {tr.vehicle.model} · <span dir="ltr">{tr.vehicle.plate}</span>
              </span>
            )}
          </div>
        )}
      </td>
      <td>
        <StatusPill status={tr.status} label={t(tripStatusKeys[tr.status])} />
      </td>
      <td>
        <Menu
          align="end"
          trigger={({ props }) => (
            <button
              type="button"
              {...props}
              className="grid h-8 w-8 place-items-center rounded-lg text-muted transition hover:bg-surface2 hover:text-fg max-md:h-10 max-md:w-10"
              aria-label={`${t('trips.rowMenu')}: ${tr.patientName}`}
              data-testid="trip-menu"
            >
              <Icon name="dots" className="h-[18px] w-[18px]" />
            </button>
          )}
        >
          <MenuItem onSelect={onOpen} icon="eye">
            {t('tripDetail.title')}
          </MenuItem>
          {tr.driver && tr.vehicle && (
            <MenuItem onSelect={onWhatsApp} icon="chat" data-testid="trip-whatsapp">
              {t('wa.title')}
            </MenuItem>
          )}
          {!closed && (
            <MenuItem onSelect={onEdit} icon="edit">
              {t('common.edit')}
            </MenuItem>
          )}
          {!closed && (
            <>
              <MenuSeparator />
              <MenuItem onSelect={onCancel} icon="x" danger data-testid="trip-cancel">
                {t('tripDetail.cancel')}
              </MenuItem>
            </>
          )}
        </Menu>
      </td>
    </tr>
  );
}

/** The kind of trip as a small tag: the direction is what a dispatcher reads first. */
function RouteBadge({ type, label }: { type: TripType; label: string }) {
  const tone = type === 'AIRPORT_TO_HOTEL' || type === 'HOTEL_TO_AIRPORT' ? 'scheduled' : 'assigned';
  return (
    <Badge tone={tone} dot={false}>
      {label}
    </Badge>
  );
}
