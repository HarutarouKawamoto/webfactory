import { useEffect, useState } from 'preact/hooks';
import { addReservation, loadReservations, validateRange, type Reservation } from '../lib/reservations';

interface Props {
  id: string;
  name: string;
}

/**
 * Rendered only for equipment that is not lent out. Mounts after hydration, so the form
 * never appears before its submit handler exists; if the user already reserved this item,
 * it shows the reason instead.
 */
export default function ReserveForm({ id, name }: Props) {
  const [state, setState] = useState<'loading' | 'open' | 'mine'>('loading');
  const [mine, setMine] = useState<Reservation | null>(null);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const r = loadReservations().find((x) => x.id === id) ?? null;
    setMine(r);
    setState(r ? 'mine' : 'open');
  }, [id]);

  if (state === 'loading') {
    return <div class="min-h-56" aria-hidden="true" />;
  }

  if (state === 'mine' && mine) {
    return (
      <div class="rounded-md border border-mine/30 bg-mine-soft p-4">
        <p class="text-xs font-bold text-mine">予約できない理由</p>
        <p role="status" aria-label="予約できない理由" class="mt-1 font-semibold text-ink">
          {`すでにあなたが予約しているため予約できません（${mine.start} 〜 ${mine.end}）`}
        </p>
        <p class="mt-3 text-sm">
          <a href="/my/" class="font-semibold text-accent-strong underline underline-offset-4">
            自分の予約を確認する
          </a>
        </p>
      </div>
    );
  }

  const onSubmit = (ev: Event) => {
    ev.preventDefault();
    const msg = validateRange(start, end);
    if (msg) {
      setError(msg);
      return;
    }
    setError(null);
    addReservation({ id, start: start.trim(), end: end.trim() });
    window.location.assign('/my/');
  };

  const field =
    'num w-full rounded-md border border-[#8a928e] bg-sheet px-3 py-2 text-base text-ink placeholder:text-[#6b7470]';

  return (
    <form onSubmit={onSubmit} noValidate class="rounded-md border border-rule bg-sheet p-4 sm:p-5">
      <p class="text-sm text-muted">
        <span class="font-semibold text-ink">{name}</span> を借りる期間を入力してください。
      </p>
      <div class="mt-4 grid gap-4 sm:grid-cols-2">
        <div class="flex flex-col gap-1">
          <label for="start" class="text-sm font-bold">
            貸出日
          </label>
          <input
            id="start"
            name="start"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="2027-01-15"
            aria-describedby="date-hint"
            aria-invalid={error?.startsWith('貸出日') ? true : undefined}
            value={start}
            onInput={(ev) => setStart((ev.currentTarget as HTMLInputElement).value)}
            class={field}
          />
        </div>
        <div class="flex flex-col gap-1">
          <label for="end" class="text-sm font-bold">
            返却日
          </label>
          <input
            id="end"
            name="end"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="2027-01-16"
            aria-describedby="date-hint"
            aria-invalid={error && !error.startsWith('貸出日') ? true : undefined}
            value={end}
            onInput={(ev) => setEnd((ev.currentTarget as HTMLInputElement).value)}
            class={field}
          />
        </div>
      </div>
      <p id="date-hint" class="mt-2 text-xs text-muted">
        YYYY-MM-DD の形式で入力します。貸出日と返却日は同じ日でもかまいません。
      </p>
      {error && (
        <p
          role="alert"
          aria-label="入力エラー"
          class="mt-4 rounded-md border-l-4 border-error bg-error-soft px-3 py-2 text-sm font-semibold text-error"
        >
          {error}
        </p>
      )}
      <button
        type="submit"
        class="mt-5 w-full rounded-md bg-accent px-5 py-2.5 text-base font-bold text-white hover:bg-accent-strong sm:w-auto"
      >
        予約する
      </button>
    </form>
  );
}
