import { useState } from 'preact/hooks';
import { calculateMeetingCost, formatYen } from '../lib/meetingCost';

type Field = 'attendees' | 'hourlyRate' | 'minutes';

interface FieldDef {
  key: Field;
  id: string;
  label: string;
  unit: string;
  min: number;
  step: number;
  placeholder: string;
  /** Neutral valid stand-in used to validate filled fields while others are still empty. */
  fallback: number;
}

const FIELDS: FieldDef[] = [
  {
    key: 'attendees',
    id: 'attendees',
    label: '参加人数',
    unit: '人',
    min: 1,
    step: 1,
    placeholder: '例: 5',
    fallback: 1,
  },
  {
    key: 'hourlyRate',
    id: 'hourly-rate',
    label: '平均時給（円）',
    unit: '円',
    min: 0,
    step: 1,
    placeholder: '例: 3000',
    fallback: 0,
  },
  {
    key: 'minutes',
    id: 'minutes',
    label: '会議時間（分）',
    unit: '分',
    min: 0,
    step: 1,
    placeholder: '例: 60',
    fallback: 0,
  },
];

type Values = Record<Field, string>;

type Outcome =
  { kind: 'empty' } | { kind: 'error'; message: string } | { kind: 'ok'; total: number; perMinute: number };

function evaluate(values: Values): Outcome {
  const trimmed = FIELDS.map((f) => values[f.key].trim());
  const allFilled = trimmed.every((v) => v !== '');
  const anyFilled = trimmed.some((v) => v !== '');
  if (!anyFilled) return { kind: 'empty' };

  // Empty fields are replaced by a valid stand-in so that a filled-but-invalid
  // field is reported right away, in the spec's order (人数 → 時給 → 時間).
  const nums = FIELDS.map((f, i) => (trimmed[i] === '' ? f.fallback : Number(trimmed[i])));
  try {
    const result = calculateMeetingCost(nums[0]!, nums[1]!, nums[2]!);
    return allFilled ? { kind: 'ok', ...result } : { kind: 'empty' };
  } catch (e) {
    return { kind: 'error', message: e instanceof Error ? e.message : '入力内容を確認してください' };
  }
}

export default function MeetingCostCalculator() {
  const [values, setValues] = useState<Values>({ attendees: '', hourlyRate: '', minutes: '' });
  const outcome = evaluate(values);

  return (
    <form
      class="grid gap-8 md:grid-cols-2"
      noValidate
      onSubmit={(e) => e.preventDefault()}
      aria-describedby="form-help"
    >
      <section
        id="input"
        aria-labelledby="input-heading"
        class="rounded-2xl border border-slate-300 bg-white p-6 shadow-sm"
      >
        <h2 id="input-heading" class="text-lg font-bold text-slate-900">
          会議の条件
        </h2>
        <p id="form-help" class="mt-1 text-sm text-slate-700">
          入力するたびに自動で計算します。
        </p>
        <div class="mt-4 grid gap-4">
          {FIELDS.map((f) => (
            <div key={f.key} class="grid gap-1">
              <label for={f.id} class="text-sm font-semibold text-slate-900">
                {f.label}
              </label>
              <div class="flex items-center gap-2">
                <input
                  id={f.id}
                  name={f.key}
                  type="number"
                  inputMode={f.key === 'attendees' ? 'numeric' : 'decimal'}
                  min={f.min}
                  step={f.step}
                  placeholder={f.placeholder}
                  autoComplete="off"
                  class="w-full rounded-lg border border-slate-500 bg-white px-3 py-2 text-lg text-slate-900 placeholder:text-slate-600 focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-500"
                  onInput={(e) => {
                    const v = e.currentTarget.value;
                    setValues((prev) => ({ ...prev, [f.key]: v }));
                  }}
                />
                <span aria-hidden="true" class="w-6 text-slate-700">
                  {f.unit}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div class="grid content-start gap-4">
        <section id="result" aria-labelledby="result-heading" class="rounded-2xl bg-slate-900 p-6 text-white">
          <h2 id="result-heading" class="text-lg font-bold">
            この会議のお値段
          </h2>
          {outcome.kind === 'ok' ? (
            <dl class="mt-4 grid gap-4">
              <div>
                <dt class="text-sm text-slate-200">合計コスト</dt>
                <dd>
                  <output role="status" aria-label="合計コスト" class="block text-4xl font-bold tabular-nums">
                    {formatYen(outcome.total)}
                  </output>
                </dd>
              </div>
              <div>
                <dt class="text-sm text-slate-200">1分あたりのコスト</dt>
                <dd>
                  <output role="status" aria-label="1分あたりのコスト" class="block text-2xl font-bold tabular-nums">
                    {formatYen(outcome.perMinute)}
                  </output>
                </dd>
              </div>
            </dl>
          ) : (
            <p class="mt-4 text-slate-200">3つの項目をすべて入力すると、ここに金額が表示されます。</p>
          )}
        </section>

        {outcome.kind === 'error' && (
          <section id="error" class="rounded-2xl border-2 border-red-700 bg-red-50 p-4">
            <h2 class="text-sm font-bold text-red-800">入力エラー</h2>
            <p role="alert" aria-label="入力エラー" class="mt-1 font-semibold text-red-800">
              {outcome.message}
            </p>
          </section>
        )}
      </div>
    </form>
  );
}
