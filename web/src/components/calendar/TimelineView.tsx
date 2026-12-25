import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../../i18n';
import { tripTypeKeys } from '../../labels';
import { tint, UNASSIGNED_COLOR } from '../../lib/colors';
import { startOfDay } from '../../lib/date';
import type { Driver, Trip } from '../../types';

const HOUR_W = 96; // px per hour
const LABEL_W = 176; // px, the sticky driver column on a computer
const LABEL_W_PHONE = 120; // px, the same column on a phone
const LANE_H = 48; // px, one trip block plus its gap
const MIN_BLOCK_MIN = 45; // a trip is never drawn narrower than 45 minutes

interface Row {
  id: string | null; // null = the "unassigned" lane
  name: string;
  sub?: string;
  color: string;
}

interface Placed {
  trip: Trip;
  start: number; // minutes from midnight
  end: number;
  lane: number;
}

const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();
const hhmm = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

/** Stack the trips of one row into lanes so two that overlap in time never cover each other. */
function place(trips: Trip[]): { items: Placed[]; lanes: number } {
  const items: Placed[] = trips
    .map((trip) => {
      const s = new Date(trip.scheduledAt);
      const start = minutesOf(s);
      const rawEnd = trip.endAt ? start + (new Date(trip.endAt).getTime() - s.getTime()) / 60000 : start + 60;
      return { trip, start, end: Math.max(rawEnd, start + MIN_BLOCK_MIN), lane: 0 };
    })
    .sort((a, b) => a.start - b.start);
  const laneEnds: number[] = [];
  for (const it of items) {
    let lane = laneEnds.findIndex((e) => e <= it.start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = it.end;
    it.lane = lane;
  }
  return { items, lanes: Math.max(1, laneEnds.length) };
}

/**
 * The day as a timeline: one row per driver (and an "unassigned" lane), time along the row. Drag a trip onto another
 * row to assign it (the screen asks the server and puts it back if that fails); click a trip for its details, or an
 * empty spot to start a new trip at that hour.
 */
export function TimelineView({
  day,
  trips,
  drivers,
  showUnassigned,
  colorMap,
  onOpen,
  onCreate,
  onAssign,
}: {
  day: Date;
  trips: Trip[];
  drivers: Driver[];
  showUnassigned: boolean;
  colorMap: Record<string, string>;
  onOpen: (trip: Trip) => void;
  onCreate: (day: Date, minutes: number) => void;
  onAssign: (trip: Trip, driverId: string | null) => void;
}) {
  const { t, intl } = useI18n();
  const scroller = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(() => window.innerWidth < 768);
  useEffect(() => {
    const on = () => setNarrow(window.innerWidth < 768);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const labelW = narrow ? LABEL_W_PHONE : LABEL_W;
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    if (showUnassigned) out.push({ id: null, name: t('calendar.unassigned'), color: UNASSIGNED_COLOR });
    drivers.forEach((d) =>
      out.push({ id: d.id, name: d.user.name, sub: d.vehicle?.plate, color: colorMap[d.id] ?? UNASSIGNED_COLOR }),
    );
    return out;
  }, [drivers, showUnassigned, colorMap, t]);

  // The visible hours: at least 06:00-22:00, wider if a trip falls outside.
  const { startH, endH } = useMemo(() => {
    let lo = 6;
    let hi = 22;
    for (const tr of trips) {
      const s = new Date(tr.scheduledAt);
      lo = Math.min(lo, s.getHours());
      const e = tr.endAt ? new Date(tr.endAt) : new Date(s.getTime() + 3600000);
      hi = Math.max(hi, e.getHours() + (e.getMinutes() ? 1 : 0), s.getHours() + 1);
    }
    return { startH: lo, endH: Math.min(24, hi) };
  }, [trips]);
  const ppm = HOUR_W / 60;
  const trackW = (endH - startH) * HOUR_W;
  const hours = Array.from({ length: endH - startH }, (_, i) => startH + i);

  const byRow = useMemo(() => {
    const map = new Map<string | null, Trip[]>();
    rows.forEach((r) => map.set(r.id, []));
    trips.forEach((tr) => map.get(tr.driverId)?.push(tr));
    return map;
  }, [rows, trips]);

  const now = new Date();
  const isToday = startOfDay(day).getTime() === startOfDay(now).getTime();
  const nowMin = minutesOf(now);
  const nowInRange = isToday && nowMin >= startH * 60 && nowMin <= endH * 60;

  // The time that matters when the day opens: the trip closest to now (today), the first trip (another day), or now.
  const focusMin = useMemo(() => {
    const starts = trips.map((tr) => minutesOf(new Date(tr.scheduledAt)));
    if (starts.length === 0) return isToday ? nowMin : 9 * 60;
    if (!isToday) return Math.min(...starts);
    return starts.reduce((best, m) => (Math.abs(m - nowMin) < Math.abs(best - nowMin) ? m : best), starts[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trips, isToday]);
  useEffect(() => {
    // Horizontal only (scrollIntoView would also move the page up and down).
    const box = scroller.current;
    const el = box?.querySelector<HTMLElement>('[data-focus]');
    if (!box || !el) return;
    const b = box.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    box.scrollBy({ left: r.left + r.width / 2 - (b.left + b.width / 2), behavior: 'auto' });
  }, [day, trips.length, labelW, focusMin]);

  const x = (min: number) => (min - startH * 60) * ppm;
  const startDrag = (e: React.DragEvent, tr: Trip) => {
    e.dataTransfer.setData('text/plain', tr.id);
    e.dataTransfer.effectAllowed = 'move';
    setDragging(tr.id);
  };
  const drop = (e: React.DragEvent, row: Row) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || dragging;
    setOver(null);
    setDragging(null);
    const tr = trips.find((x2) => x2.id === id);
    if (tr && tr.driverId !== row.id) onAssign(tr, row.id);
  };
  const clickTrack = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-trip]')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const rtl = getComputedStyle(e.currentTarget).direction === 'rtl';
    const px = rtl ? rect.right - e.clientX : e.clientX - rect.left;
    const min = Math.round((startH * 60 + px / ppm) / 15) * 15;
    onCreate(day, Math.min(Math.max(min, startH * 60), 23 * 60 + 45));
  };

  return (
    <div ref={scroller} className="h-full overflow-auto rounded-2xl border border-border bg-surface" data-testid="timeline">
      <div className="relative" style={{ width: labelW + trackW, minHeight: '100%' }}>
        {/* The hours */}
        <div className="sticky top-0 z-20 flex border-b border-border bg-surface2">
          <div className="sticky start-0 z-30 flex shrink-0 items-center border-e border-border bg-surface2 px-3 text-xs md:px-4 font-medium text-muted" style={{ width: labelW, height: 36 }}>
            {t('calendar.timelineDrivers')}
          </div>
          <div className="relative shrink-0" style={{ width: trackW, height: 36 }} aria-hidden>
            {hours.map((h) => (
              <span key={h} className="absolute top-0 flex h-full items-center border-s border-border ps-2 text-xs text-muted tnum" style={{ insetInlineStart: x(h * 60) }}>
                <bdi dir="ltr">{hhmm(h * 60)}</bdi>
              </span>
            ))}
          </div>
        </div>

        {rows.map((row) => {
          const { items, lanes } = place(byRow.get(row.id) ?? []);
          const height = lanes * LANE_H + 12;
          const isOver = over === (row.id ?? 'none') && dragging != null;
          return (
            <div key={row.id ?? 'none'} className="flex border-b border-border last:border-b-0" data-testid={`timeline-row-${row.id ?? 'unassigned'}`}>
              <div className="sticky start-0 z-10 flex shrink-0 flex-col justify-center gap-0.5 border-e border-border bg-surface px-3 md:px-4" style={{ width: labelW, minHeight: height }}>
                <span className="flex items-center gap-2 text-[13px] font-semibold text-fg">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: row.color }} aria-hidden />
                  <span className="truncate">{row.name}</span>
                </span>
                {row.sub && (
                  <span className="truncate ps-[18px] text-xs text-muted tnum" dir="ltr">
                    {row.sub}
                  </span>
                )}
              </div>
              <div
                className={`relative shrink-0 transition-colors ${isOver ? 'bg-[var(--accent-soft)]' : ''}`}
                style={{
                  width: trackW,
                  height,
                  backgroundImage: 'linear-gradient(to right, var(--border) 1px, transparent 1px)',
                  backgroundSize: `${HOUR_W}px 100%`,
                }}
                onClick={clickTrack}
                onDragOver={(e) => {
                  if (!dragging) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  setOver(row.id ?? 'none');
                }}
                onDragLeave={() => setOver((o) => (o === (row.id ?? 'none') ? null : o))}
                onDrop={(e) => drop(e, row)}
              >
                {items.map(({ trip, start, end, lane }) => {
                  const color = row.id ? row.color : UNASSIGNED_COLOR;
                  const time = new Date(trip.scheduledAt).toLocaleTimeString(intl, { hour: '2-digit', minute: '2-digit', hour12: false });
                  const closed = trip.status === 'CANCELLED';
                  return (
                    <button
                      key={trip.id}
                      type="button"
                      draggable
                      data-trip={trip.id}
                      onDragStart={(e) => startDrag(e, trip)}
                      onDragEnd={() => {
                        setDragging(null);
                        setOver(null);
                      }}
                      onClick={() => onOpen(trip)}
                      className={`absolute flex flex-col justify-center overflow-hidden rounded-lg border-s-[3px] px-2.5 text-start transition hover:brightness-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)] ${dragging === trip.id ? 'opacity-40' : ''} ${closed ? 'line-through decoration-muted' : ''}`}
                      style={{
                        insetInlineStart: x(start),
                        width: Math.max((end - start) * ppm - 4, 56),
                        top: 6 + lane * LANE_H,
                        height: LANE_H - 6,
                        backgroundColor: tint(color, 18),
                        borderInlineStartColor: color,
                      }}
                      title={`${trip.patientName} · ${time} · ${t(tripTypeKeys[trip.type])}`}
                      aria-label={`${trip.patientName}, ${time}, ${t(tripTypeKeys[trip.type])}`}
                    >
                      <span className="truncate text-xs font-semibold text-fg">{trip.patientName}</span>
                      <span className="truncate text-[11px] text-fg/70 tnum" dir="ltr">
                        {time}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}

        {rows.length > 0 && trips.length === 0 && (
          <p className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-[13px] text-muted">{t('calendar.dayEmpty')}</p>
        )}

        <span data-focus className="pointer-events-none absolute top-0 h-px w-px" style={{ insetInlineStart: labelW + x(Math.min(Math.max(focusMin, startH * 60), endH * 60)) }} aria-hidden />

        {/* Now */}
        {nowInRange && (
          <div
            data-now
            className="pointer-events-none absolute bottom-0 z-[5] w-px bg-[var(--st-alert-dot)]"
            style={{ insetInlineStart: labelW + x(nowMin), top: 36 }}
            aria-hidden
          >
            <span className="absolute -top-1 -start-[3px] h-[7px] w-[7px] rounded-full bg-[var(--st-alert-dot)]" />
          </div>
        )}
      </div>
    </div>
  );
}
