import { useEffect, useState } from 'preact/hooks';
import CategoryIcon from './CategoryIcon';
import { findEquipment, formatCount, loadReservations, removeReservation, type Reservation } from '../lib/reservations';

function days(start: string, end: string): number {
  const ms = Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`);
  return Math.round(ms / 86_400_000) + 1;
}

export default function MyReservations() {
  const [list, setList] = useState<Reservation[] | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setList(loadReservations());
  }, []);

  const cancel = (r: Reservation, name: string) => {
    removeReservation(r.id);
    setList(loadReservations());
    setNotice(`${name} の予約を取り消しました。また借りられる状態に戻りました。`);
  };

  const items = (list ?? [])
    .map((r) => ({ r, e: findEquipment(r.id) }))
    .filter((x): x is { r: Reservation; e: NonNullable<ReturnType<typeof findEquipment>> } => Boolean(x.e))
    .sort((a, b) => a.r.start.localeCompare(b.r.start));

  return (
    <div>
      <div class="flex items-end justify-between gap-4 border-y border-rule bg-sheet px-4 py-3">
        <p class="text-sm text-muted">借りる予定の備品と期間です。不要になったら取り消してください。</p>
        <div class="flex shrink-0 flex-col items-end">
          <span class="text-xs font-bold text-muted">予約件数</span>
          <output role="status" aria-label="予約件数" class="num min-h-6 text-2xl font-bold leading-none">
            {list === null ? '' : formatCount(items.length)}
          </output>
        </div>
      </div>

      <p class="sr-only" aria-live="polite">
        {notice}
      </p>

      {list !== null && items.length === 0 && (
        <div class="flex flex-col items-center gap-3 border-b border-rule bg-sheet px-4 py-12 text-center">
          <svg viewBox="0 0 64 48" width="96" height="72" aria-hidden="true" focusable="false" class="text-rule">
            <rect x="8" y="6" width="48" height="36" rx="3" fill="none" stroke="currentColor" stroke-width="3" />
            <path d="M18 18h28M18 26h28M18 34h14" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
          </svg>
          <p class="font-bold">予約はまだありません</p>
          <a href="/" class="text-sm font-semibold text-accent-strong underline underline-offset-4">
            備品を探す
          </a>
        </div>
      )}

      {items.length > 0 && (
        <ul class="divide-y divide-rule border-b border-rule bg-sheet">
          {items.map(({ r, e }) => {
            const hid = `my-${e.id}`;
            const n = days(r.start, r.end);
            return (
              <li key={r.id}>
                <article
                  aria-labelledby={hid}
                  class="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 px-4 py-4 sm:grid-cols-[auto_1fr_auto] sm:items-center"
                >
                  <span class="flex h-11 w-11 items-center justify-center rounded-md bg-mine-soft text-mine">
                    <CategoryIcon category={e.category} />
                  </span>
                  <div class="min-w-0">
                    <h2 id={hid} class="text-base font-bold tracking-tight">
                      <a
                        href={`/equipment/${e.id}/`}
                        class="text-ink underline decoration-rule decoration-2 underline-offset-4 hover:decoration-accent"
                      >
                        {e.name}
                      </a>
                    </h2>
                    <p class="mt-0.5 flex flex-wrap items-baseline gap-x-3 text-sm">
                      <span class="num font-semibold">{`${r.start} 〜 ${r.end}`}</span>
                      <span class="text-xs text-muted">{n}日間</span>
                      <span class="text-xs text-muted">受け取り：{e.location}</span>
                    </p>
                  </div>
                  <div class="col-start-2 sm:col-start-3">
                    <button
                      type="button"
                      aria-label={`${e.name} の予約を取り消す`}
                      onClick={() => cancel(r, e.name)}
                      class="rounded-md border border-error/50 bg-sheet px-3 py-1.5 text-sm font-bold text-error hover:bg-error-soft"
                    >
                      取り消す
                    </button>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
