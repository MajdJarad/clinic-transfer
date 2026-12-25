import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api';
import { useI18n } from '../../i18n';
import type { Driver, Trip, Vehicle } from '../../types';
import { Icon } from '../Icon';

export interface PaletteLink {
  to: string;
  label: string;
  icon: string;
}

interface Result {
  key: string;
  group: string;
  label: string;
  hint?: string;
  icon: string;
  to: string;
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g, '');

/**
 * Search everything from the keyboard (Ctrl/Cmd+K, or "/"): the pages, and the trips, drivers and vehicles the app
 * already loads (no new server call). Arrow keys move, Enter opens, Esc closes.
 */
export function CommandPalette({ open, onClose, pages }: { open: boolean; onClose: () => void; pages: PaletteLink[] }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    setQ('');
    setActive(0);
    input.current?.focus();
    let live = true;
    Promise.all([api.trips.list({}).catch(() => []), api.drivers.list().catch(() => []), api.vehicles.list().catch(() => [])]).then(([tr, d, v]) => {
      if (!live) return;
      setTrips(tr);
      setDrivers(d);
      setVehicles(v);
    });
    return () => {
      live = false;
    };
  }, [open]);

  const results = useMemo<Result[]>(() => {
    const n = norm(q.trim());
    const out: Result[] = [];
    for (const p of pages) if (!n || norm(p.label).includes(n)) out.push({ key: `p:${p.to}`, group: t('cmd.pages'), label: p.label, icon: p.icon, to: p.to });
    if (!n) return out;
    trips
      .filter((x) => norm(`${x.patientName} ${x.patientPhone} ${x.origin} ${x.destination}`).includes(n))
      .slice(0, 6)
      .forEach((x) => out.push({ key: `t:${x.id}`, group: t('cmd.trips'), label: x.patientName || '—', hint: new Date(x.scheduledAt).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' }), icon: 'list', to: `/trips-list?q=${encodeURIComponent(x.patientName || x.patientPhone)}` }));
    drivers
      .filter((x) => norm(`${x.user.name} ${x.user.phone ?? ''} ${x.vehicle?.plate ?? ''}`).includes(n))
      .slice(0, 5)
      .forEach((x) => out.push({ key: `d:${x.id}`, group: t('cmd.drivers'), label: x.user.name, hint: x.vehicle?.plate, icon: 'user', to: `/drivers?q=${encodeURIComponent(x.user.name)}` }));
    vehicles
      .filter((x) => norm(`${x.plate} ${x.make} ${x.model}`).includes(n))
      .slice(0, 5)
      .forEach((x) => out.push({ key: `v:${x.id}`, group: t('cmd.vehicles'), label: x.plate, hint: `${x.make} ${x.model}`, icon: 'car', to: `/vehicles?q=${encodeURIComponent(x.plate)}` }));
    return out;
  }, [q, pages, trips, drivers, vehicles, t]);

  useEffect(() => setActive(0), [q]);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  if (!open) return null;
  const go = (r: Result | undefined) => {
    if (!r) return;
    onClose();
    navigate(r.to);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(results[active]);
    }
  };
  let lastGroup = '';
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-slate-950/45 p-3 pt-[10vh]" onClick={onClose} data-testid="command-palette">
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--sh-float)]"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKey}
        role="dialog"
        aria-modal="true"
        aria-label={t('cmd.open')}
      >
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Icon name="search" className="h-[18px] w-[18px] text-muted" />
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t('cmd.placeholder')}
            aria-label={t('cmd.open')}
            role="combobox"
            aria-expanded="true"
            aria-controls="cmd-list"
            aria-activedescendant={results[active] ? `cmd-${results[active].key}` : undefined}
            className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-muted"
          />
          <kbd className="hidden rounded-md border border-border px-1.5 py-0.5 text-[11px] text-muted sm:block" dir="ltr">
            Esc
          </kbd>
        </div>
        <ul id="cmd-list" ref={list} role="listbox" className="max-h-[min(24rem,60dvh)] overflow-y-auto p-1.5">
          {results.length === 0 && <li className="px-3 py-8 text-center text-[13px] text-muted">{t('cmd.noResults')}</li>}
          {results.map((r, i) => {
            const header = r.group !== lastGroup ? r.group : null;
            lastGroup = r.group;
            return (
              <li key={r.key} role="presentation">
                {header && <p className="px-3 pb-1 pt-2 text-xs font-medium text-muted">{header}</p>}
                <div
                  id={`cmd-${r.key}`}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(r)}
                  className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-[13px] ${i === active ? 'bg-surface2 text-fg' : 'text-fg'}`}
                >
                  <Icon name={r.icon} className="h-4 w-4 text-muted" />
                  <span className="min-w-0 flex-1 truncate">{r.label}</span>
                  {r.hint && (
                    <span className="shrink-0 text-xs text-muted tnum" dir="ltr">
                      {r.hint}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>,
    document.body,
  );
}
