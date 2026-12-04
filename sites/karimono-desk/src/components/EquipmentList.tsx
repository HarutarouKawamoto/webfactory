import { useEffect, useMemo, useState } from 'preact/hooks';
import CategoryIcon from './CategoryIcon';
import StatusBadge from './StatusBadge';
import { CATEGORIES, equipment, formatCount, loadReservations, statusOf } from '../lib/reservations';

const ALL = 'すべて';

export default function EquipmentList() {
  const [ready, setReady] = useState(false);
  const [category, setCategory] = useState<string>(ALL);
  const [reserved, setReserved] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setReserved(new Set(loadReservations().map((r) => r.id)));
    setReady(true);
  }, []);

  const visible = useMemo(
    () => (category === ALL ? equipment : equipment.filter((e) => e.category === category)),
    [category],
  );

  const tally = useMemo(() => {
    const t = { ok: 0, out: 0, mine: 0 };
    for (const e of visible) t[statusOf(e, reserved)] += 1;
    return t;
  }, [visible, reserved]);

  const total = visible.length || 1;
  const okW = (tally.ok / total) * 100;
  const mineW = (tally.mine / total) * 100;
  const outW = (tally.out / total) * 100;

  return (
    <div>
      <div class="flex flex-wrap items-end justify-between gap-4 border-y border-rule bg-sheet px-4 py-3">
        <div class="flex flex-col gap-1">
          <label for="category" class="text-xs font-bold text-muted">
            種類
          </label>
          <select
            id="category"
            disabled={!ready}
            value={category}
            onChange={(ev) => setCategory((ev.currentTarget as HTMLSelectElement).value)}
            class="min-w-44 rounded-md border border-[#8a928e] bg-sheet px-3 py-2 text-sm font-semibold text-ink disabled:opacity-70"
          >
            <option value={ALL}>{ALL}</option>
            {CATEGORIES.map((c) => (
              <option value={c} key={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div class="flex items-center gap-4">
          <div class="flex flex-col items-end">
            <span class="text-xs font-bold text-muted" id="count-label">
              表示件数
            </span>
            <output role="status" aria-label="表示件数" class="num text-2xl font-bold leading-none text-ink">
              {formatCount(visible.length)}
            </output>
          </div>
          <div class="flex w-32 flex-col gap-1 sm:w-40">
            <svg
              viewBox="0 0 100 10"
              width="100%"
              height="10"
              preserveAspectRatio="none"
              role="img"
              aria-label={`借りられる備品 ${tally.ok}件、予約した備品 ${tally.mine}件、貸し出されている備品 ${tally.out}件`}
              class="overflow-hidden rounded-sm"
            >
              <rect x="0" y="0" width={okW} height="10" fill="var(--color-ok)" />
              <rect x={okW} y="0" width={mineW} height="10" fill="var(--color-mine)" />
              <rect x={okW + mineW} y="0" width={outW} height="10" fill="var(--color-out)" />
            </svg>
            <span class="num text-right text-[11px] text-muted">
              空き {tally.ok} / {visible.length}
            </span>
          </div>
        </div>
      </div>

      <ul class="divide-y divide-rule border-b border-rule bg-sheet">
        {visible.map((e) => {
          const st = statusOf(e, reserved);
          const headingId = `eq-${e.id}`;
          return (
            <li key={e.id}>
              <article
                aria-labelledby={headingId}
                class="group relative grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-1 px-4 py-3 hover:bg-accent-soft/50 sm:grid-cols-[auto_1fr_auto] sm:items-center"
              >
                <span
                  class={`row-span-2 mt-0.5 flex h-11 w-11 items-center justify-center rounded-md sm:row-span-1 sm:mt-0 ${
                    st === 'out' ? 'bg-[#ecebe5] text-muted' : 'bg-accent-soft text-accent-strong'
                  }`}
                >
                  <CategoryIcon category={e.category} />
                </span>
                <div class="min-w-0">
                  <h2 id={headingId} class="text-base font-bold tracking-tight">
                    <a
                      href={`/equipment/${e.id}/`}
                      class="rounded-sm text-ink underline decoration-rule decoration-2 underline-offset-4 group-hover:decoration-accent"
                    >
                      {e.name}
                    </a>
                  </h2>
                  <p class="flex flex-wrap gap-x-3 text-xs text-muted">
                    <span class="font-semibold text-ink">種類：{e.category}</span>
                    <span>{e.location}</span>
                    {st === 'out' && e.returnDue && <span class="num">返却予定 {e.returnDue}</span>}
                  </p>
                </div>
                <div class="col-start-2 sm:col-start-3">
                  <StatusBadge status={st} />
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
