import { useState } from 'preact/hooks';
import { formatYen, peopleError, splitEvenly, splitWithOrganizer, totalError } from '../lib/warikan';

type Mode = 'even' | 'organizer';

type Result =
  | { kind: 'empty' }
  | { kind: 'error'; message: string }
  | { kind: 'even'; people: number; perPerson: number; change: number }
  | { kind: 'organizer'; people: number; othersPay: number; organizerPay: number };

function compute(totalText: string, peopleText: string, unit: number, mode: Mode): Result {
  const total = totalText.trim() === '' ? null : Number(totalText);
  const people = peopleText.trim() === '' ? null : Number(peopleText);
  const message = (total !== null && totalError(total)) || (people !== null && peopleError(people)) || null;
  if (message) return { kind: 'error', message };
  if (total === null || people === null) return { kind: 'empty' };
  try {
    if (mode === 'even') return { kind: 'even', people, ...splitEvenly(total, people, unit) };
    return { kind: 'organizer', people, ...splitWithOrganizer(total, people, unit) };
  } catch (e) {
    return { kind: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}

function Amount({ label, value, big }: { label: string; value: number; big?: boolean }) {
  const text = formatYen(value);
  return (
    <output
      role="status"
      aria-label={label}
      class={`num block font-bold leading-none tracking-tight ${big ? 'text-[clamp(2.75rem,11vw,4.25rem)]' : 'text-2xl'}`}
    >
      {text.slice(0, -1)}
      <span class={big ? 'ml-1 text-[0.45em]' : 'ml-0.5 text-[0.7em]'}>円</span>
    </output>
  );
}

export default function WarikanCalc() {
  const [total, setTotal] = useState('');
  const [people, setPeople] = useState('');
  const [unit, setUnit] = useState(100);
  const [mode, setMode] = useState<Mode>('even');

  const result = compute(total, people, unit, mode);

  return (
    <div class="grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-10">
      <form class="grid grid-cols-2 gap-x-3 gap-y-3" onSubmit={(e) => e.preventDefault()} aria-label="割り勘の条件">
        <div class="col-span-2">
          <label for="total" class="block text-sm font-bold">
            合計金額
          </label>
          <div class="relative mt-1">
            <input
              id="total"
              class="field pr-9"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              placeholder="12000"
              value={total}
              onInput={(e) => setTotal(e.currentTarget.value)}
            />
            <span aria-hidden="true" class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted">
              円
            </span>
          </div>
        </div>

        <div>
          <label for="people" class="block text-sm font-bold">
            人数
          </label>
          <div class="relative mt-1">
            <input
              id="people"
              class="field pr-9"
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              placeholder="4"
              value={people}
              onInput={(e) => setPeople(e.currentTarget.value)}
            />
            <span aria-hidden="true" class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted">
              人
            </span>
          </div>
        </div>

        <div>
          <label for="unit" class="block text-sm font-bold">
            端数の単位
          </label>
          <select
            id="unit"
            class="field mt-1 cursor-pointer"
            value={String(unit)}
            onChange={(e) => setUnit(Number(e.currentTarget.value))}
          >
            <option value="1">1円</option>
            <option value="10">10円</option>
            <option value="100">100円</option>
          </select>
        </div>

        <fieldset class="col-span-2">
          <legend class="text-sm font-bold">幹事の負担</legend>
          <div class="mt-1 grid grid-cols-2 gap-2">
            {(
              [
                ['even', '均等'],
                ['organizer', '多め'],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                class={`flex cursor-pointer items-center gap-2 rounded-lg border-2 border-ink px-3 py-2 font-bold ${
                  mode === value ? 'bg-ink text-slip' : 'bg-slip'
                }`}
              >
                <input
                  type="radio"
                  name="mode"
                  value={value}
                  checked={mode === value}
                  onChange={() => setMode(value)}
                  class="size-4 accent-kaki"
                />
                {label}
              </label>
            ))}
          </div>
          <p class="mt-1 text-xs text-muted">「多め」は端数ぶんを幹事がまとめて引き受けます</p>
        </fieldset>
      </form>

      <section aria-labelledby="result-heading" class="slip relative px-5 pt-4 pb-5">
        <h2
          id="result-heading"
          class="flex items-baseline justify-between border-b-2 border-dashed border-rule pb-2 text-sm font-bold"
        >
          <span>お会計メモ</span>
          <span class="text-xs font-normal text-muted">{unit}円単位</span>
        </h2>

        {result.kind === 'empty' && (
          <p class="py-6 text-muted">
            合計金額と人数を入れると、
            <br />
            ここに1人あたりの金額が出ます。
          </p>
        )}

        {result.kind === 'error' && (
          <div class="my-4 rounded-md border-l-4 border-kaki bg-kaki-soft px-3 py-3">
            <p class="text-xs font-bold text-kaki">おっと、ここを直してください</p>
            <p role="alert" aria-label="入力エラー" class="mt-1 font-bold">
              {result.message}
            </p>
          </div>
        )}

        {result.kind === 'even' && (
          <div>
            <p class="mt-3 text-sm font-bold text-kaki">1人あたり</p>
            <Amount label="1人あたりの金額" value={result.perPerson} big />
            <div class="mt-4 flex items-baseline justify-between gap-3 border-t-2 border-dashed border-rule pt-3">
              <p class="text-sm">おつり（集めすぎたぶん）</p>
              <Amount label="おつり" value={result.change} />
            </div>
            <p class="num mt-2 text-xs text-muted">
              {formatYen(result.perPerson)} × {result.people}人 = {formatYen(result.perPerson * result.people)}
            </p>
          </div>
        )}

        {result.kind === 'organizer' && (
          <div>
            <p class="mt-3 text-sm font-bold text-kaki">幹事以外（1人あたり）</p>
            <Amount label="幹事以外の支払額" value={result.othersPay} big />
            <div class="mt-4 flex items-baseline justify-between gap-3 border-t-2 border-dashed border-rule pt-3">
              <p class="text-sm">幹事</p>
              <Amount label="幹事の支払額" value={result.organizerPay} />
            </div>
            <p class="num mt-2 text-xs text-muted">
              {formatYen(result.othersPay)} × {result.people - 1}人 ＋ {formatYen(result.organizerPay)} ={' '}
              {formatYen(result.othersPay * (result.people - 1) + result.organizerPay)}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
