import { useEffect, useRef, useState } from 'preact/hooks';
import { calcSupplies, checklistItems, formatAmount, remainingCount } from '../lib/bosaiBag';

type CountKey = 'adults' | 'children' | 'infants' | 'pets';

const FIELDS: { key: CountKey; label: string; hint: string; unit: string }[] = [
  { key: 'adults', label: '大人の人数', hint: '中学生以上', unit: '人' },
  { key: 'children', label: '子どもの人数', hint: '小学生くらいまで', unit: '人' },
  { key: 'infants', label: '乳幼児の人数', hint: 'ミルクが必要な年齢', unit: '人' },
  { key: 'pets', label: 'ペットの数', hint: '一緒に避難する子', unit: '匹' },
];

const ITEM_NOTES: Record<string, string> = {
  飲料水: '上の「必要な水」が目安',
  非常食: 'そのまま食べられるもの',
  懐中電灯: '予備の電池もいっしょに',
  モバイルバッテリー: '充電しておく',
  救急セット: 'ばんそうこう・消毒液など',
  常備薬: 'お薬手帳のコピーも',
  携帯トイレ: '1人1日5回分くらい',
  現金: '小銭もあると安心',
  ペット用の水: '上の「ペット用の水」が目安',
  ペット用の食料: 'ふだんのフードを少し多めに',
};

const DEFAULTS: Record<CountKey, string> = { adults: '1', children: '0', infants: '0', pets: '0' };

/** 空欄は0、それ以外はそのまま数値に（不正値の判定は calcSupplies に任せる） */
function toNumber(raw: string): number {
  const trimmed = raw.trim();
  return trimmed === '' ? 0 : Number(trimmed);
}

function BottleRow({ liters }: { liters: number }) {
  const bottles = Math.ceil(liters / 2);
  const shown = Math.min(bottles, 20);
  return (
    <div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={`0 0 ${shown * 11} 24`}
        width={shown * 11}
        height="24"
        class="max-w-full shrink text-water"
      >
        {Array.from({ length: shown }, (_, i) => (
          <g key={i} transform={`translate(${i * 11} 0)`} fill="currentColor">
            <rect x="3" y="0" width="3" height="3" rx="0.5" />
            <path d="M2 4h5l1.5 3v15a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V7z" opacity="0.85" />
          </g>
        ))}
      </svg>
      <p class="shrink-0 text-sm text-muted">
        2Lボトルでおよそ<span class="tabular-nums font-semibold text-ink">{bottles}</span>本
        {bottles > shown ? '（一部を図示）' : ''}
      </p>
    </div>
  );
}

function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 26;
  const c = 2 * Math.PI * r;
  const ratio = total === 0 ? 0 : done / total;
  return (
    <svg
      role="img"
      aria-label={`${total}品目中${done}品目を用意済み`}
      viewBox="0 0 64 64"
      width="64"
      height="64"
      class="shrink-0"
    >
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--color-line)" stroke-width="7" />
      <circle
        cx="32"
        cy="32"
        r={r}
        fill="none"
        stroke="var(--color-accent)"
        stroke-width="7"
        stroke-linecap="round"
        stroke-dasharray={`${c * ratio} ${c}`}
        transform="rotate(-90 32 32)"
      />
    </svg>
  );
}

export default function BagChecker() {
  const [values, setValues] = useState<Record<CountKey, string>>(DEFAULTS);
  const [days, setDays] = useState<3 | 7>(3);
  const [checked, setChecked] = useState<string[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // 読み込み直後（ハイドレーション前）に入力された値を状態へ取り込む
  useEffect(() => {
    const form = formRef.current;
    if (form) {
      const next = { ...DEFAULTS };
      for (const f of FIELDS) {
        const el = form.elements.namedItem(f.key);
        if (el instanceof HTMLInputElement) next[f.key] = el.value;
      }
      setValues(next);
      const seven = form.elements.namedItem('days-7');
      if (seven instanceof HTMLInputElement && seven.checked) setDays(7);
    }
    const list = listRef.current;
    if (list) {
      const boxes = Array.from(list.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
      setChecked(boxes.filter((b) => b.checked).map((b) => b.value));
    }
  }, []);

  const nums = {
    adults: toNumber(values.adults),
    children: toNumber(values.children),
    infants: toNumber(values.infants),
    pets: toNumber(values.pets),
  };

  let result: ReturnType<typeof calcSupplies> | null = null;
  let error = '';
  try {
    result = calcSupplies({ ...nums, days });
  } catch (e) {
    error = e instanceof Error ? e.message : '入力を確かめてください';
  }

  const petCount = Number.isInteger(nums.pets) && nums.pets > 0 ? nums.pets : 0;
  const items = checklistItems(petCount);
  const remaining = remainingCount(items, checked);
  const doneCount = items.length - remaining;

  const setField = (key: CountKey, raw: string) => setValues((v) => ({ ...v, [key]: raw }));
  const step = (key: CountKey, delta: number) => {
    const n = toNumber(values[key]);
    const base = Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
    setField(key, String(Math.max(0, base + delta)));
  };
  const toggle = (item: string, on: boolean) =>
    setChecked((c) => (on ? (c.includes(item) ? c : [...c, item]) : c.filter((x) => x !== item)));

  return (
    <div class="grid gap-10">
      <div class="grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-12">
        {/* 入力 */}
        <section aria-labelledby="input-heading">
          <h2 id="input-heading" class="section-label">
            <span class="step-num" aria-hidden="true">
              1
            </span>
            家族の人数と日数
          </h2>
          <form ref={formRef} class="mt-4 grid gap-3" onSubmit={(e) => e.preventDefault()} noValidate>
            {FIELDS.map((f) => (
              <div key={f.key} class="field-row">
                <div class="min-w-0">
                  <label for={`f-${f.key}`} class="block font-semibold text-ink">
                    {f.label}
                  </label>
                  <span id={`f-${f.key}-hint`} class="block text-xs text-muted">
                    {f.hint}
                  </span>
                </div>
                <div class="stepper">
                  <button
                    type="button"
                    class="step-btn"
                    aria-label={`${f.label}を1減らす`}
                    onClick={() => step(f.key, -1)}
                  >
                    <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="14" height="14">
                      <path d="M3 8h10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                    </svg>
                  </button>
                  <input
                    id={`f-${f.key}`}
                    name={f.key}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={1}
                    value={values[f.key]}
                    aria-describedby={`f-${f.key}-hint`}
                    class="num-input"
                    onInput={(e) => setField(f.key, e.currentTarget.value)}
                  />
                  <span class="w-5 text-sm text-muted" aria-hidden="true">
                    {f.unit}
                  </span>
                  <button
                    type="button"
                    class="step-btn"
                    aria-label={`${f.label}を1増やす`}
                    onClick={() => step(f.key, 1)}
                  >
                    <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="14" height="14">
                      <path d="M3 8h10M8 3v10" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}

            <fieldset class="mt-2">
              <legend class="font-semibold text-ink">備える日数</legend>
              <div class="mt-2 grid grid-cols-2 gap-2">
                {([3, 7] as const).map((d) => (
                  <label key={d} class="day-choice">
                    <input
                      type="radio"
                      name="days"
                      id={`days-${d}`}
                      value={String(d)}
                      checked={days === d}
                      class="day-radio"
                      onChange={() => setDays(d)}
                    />
                    <span>{d}日分</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </form>
        </section>

        {/* 結果 */}
        <section aria-labelledby="result-heading" class="result-panel">
          <h2 id="result-heading" class="section-label">
            <span class="step-num" aria-hidden="true">
              2
            </span>
            用意したい量（{days}日分）
          </h2>

          {error ? (
            <div class="mt-5 flex gap-3 rounded-md border-l-4 border-warn bg-warn-soft p-4">
              <svg
                aria-hidden="true"
                focusable="false"
                viewBox="0 0 20 20"
                width="20"
                height="20"
                class="mt-0.5 shrink-0 text-warn"
              >
                <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" stroke-width="1.6" />
                <path d="M10 5.5v5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                <circle cx="10" cy="14.2" r="1.1" fill="currentColor" />
              </svg>
              <p role="alert" aria-label="入力エラー" class="font-semibold text-ink">
                {error}
              </p>
            </div>
          ) : null}

          {result ? (
            <div class="mt-5 grid gap-6">
              <div>
                <p class="text-sm font-semibold text-muted">
                  必要な水
                  <span class="ml-2 font-normal">1人1日3L＋乳幼児はミルク用に1L</span>
                </p>
                <output role="status" aria-label="必要な水" class="big-num text-water">
                  {formatAmount(result.waterL, 'L')}
                </output>
                <BottleRow liters={result.waterL} />
              </div>
              <div class="border-t border-line pt-5">
                <p class="text-sm font-semibold text-muted">
                  必要な食料<span class="ml-2 font-normal">1人1日3食</span>
                </p>
                <output role="status" aria-label="必要な食料" class="big-num text-food">
                  {formatAmount(result.meals, '食')}
                </output>
              </div>
              {petCount > 0 ? (
                <div class="grid grid-cols-2 gap-4 border-t border-dashed border-line pt-5">
                  <div>
                    <p class="text-sm font-semibold text-muted">ペット用の水</p>
                    <output role="status" aria-label="ペット用の水" class="mid-num text-water">
                      {formatAmount(result.petWaterL, 'L')}
                    </output>
                  </div>
                  <div>
                    <p class="text-sm font-semibold text-muted">ペット用の食料</p>
                    <output role="status" aria-label="ペット用の食料" class="mid-num text-food">
                      {formatAmount(result.petMeals, '食')}
                    </output>
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <p class="mt-4 text-sm text-muted">入力を直すと、すぐにここへ必要な量が出ます。</p>
          )}
        </section>
      </div>

      {/* チェックリスト */}
      <section aria-labelledby="check-heading" class="border-t-2 border-ink pt-6">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <h2 id="check-heading" class="section-label">
            <span class="step-num" aria-hidden="true">
              3
            </span>
            持ち出し袋のチェック
          </h2>
          <div class="flex items-center gap-3">
            <ProgressRing done={doneCount} total={items.length} />
            <div>
              <p class="text-xs font-semibold text-muted">残りの品目数</p>
              <output role="status" aria-label="残りの品目数" class="mid-num text-ink">
                {`${remaining}品目`}
              </output>
            </div>
          </div>
        </div>
        <ul ref={listRef} class="mt-5 grid gap-x-8 sm:grid-cols-2">
          {items.map((item) => {
            const id = `item-${item}`;
            const isOn = checked.includes(item);
            return (
              <li key={item} class="border-b border-line">
                <label for={id} class="check-row">
                  <input
                    id={id}
                    type="checkbox"
                    value={item}
                    checked={isOn}
                    class="check-box"
                    onChange={(e) => toggle(item, e.currentTarget.checked)}
                  />
                  <span class="min-w-0">
                    <span class={`block font-semibold ${isOn ? 'text-muted line-through' : 'text-ink'}`}>
                      {item}
                      <span class="sr-only">を用意した</span>
                    </span>
                    <span class="block text-xs text-muted" aria-hidden="true">
                      {ITEM_NOTES[item]}
                    </span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
