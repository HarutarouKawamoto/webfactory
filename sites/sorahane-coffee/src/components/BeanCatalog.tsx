import { useEffect, useState } from 'preact/hooks';

export interface BeanCard {
  slug: string;
  name: string;
  country: string;
  roast: string;
  notes: string[];
  pricePer100g: number;
}

interface Props {
  beans: BeanCard[];
  countries: string[];
}

const ALL = 'すべて';
const ROASTS = ['浅煎り', '中煎り', '深煎り'];
const yen = new Intl.NumberFormat('ja-JP');

const selectClass =
  'mt-1 block w-full rounded-lg border border-stone-400 bg-white px-3 py-2 text-base text-stone-900 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-800 disabled:cursor-wait';

export default function BeanCatalog({ beans, countries }: Props) {
  // Controls stay disabled until hydration so an early selection is never silently lost.
  const [ready, setReady] = useState(false);
  const [roast, setRoast] = useState(ALL);
  const [country, setCountry] = useState(ALL);

  useEffect(() => {
    setReady(true);
  }, []);

  const visible = beans.filter(
    (b) => (roast === ALL || b.roast === roast) && (country === ALL || b.country === country),
  );

  const reset = () => {
    setRoast(ALL);
    setCountry(ALL);
  };

  return (
    <div>
      <section
        id="filters"
        aria-labelledby="filters-heading"
        class="rounded-2xl border border-stone-300 bg-white/70 p-5"
      >
        <h2 id="filters-heading" class="text-lg font-semibold text-stone-900">
          豆を絞り込む
        </h2>
        <div class="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <label for="filter-roast" class="text-sm font-medium text-stone-800">
              焙煎度
            </label>
            <select
              id="filter-roast"
              class={selectClass}
              value={roast}
              disabled={!ready}
              onChange={(e) => setRoast((e.currentTarget as HTMLSelectElement).value)}
            >
              <option value={ALL}>{ALL}</option>
              {ROASTS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label for="filter-country" class="text-sm font-medium text-stone-800">
              産地の国
            </label>
            <select
              id="filter-country"
              class={selectClass}
              value={country}
              disabled={!ready}
              onChange={(e) => setCountry((e.currentTarget as HTMLSelectElement).value)}
            >
              <option value={ALL}>{ALL}</option>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
        <p class="mt-4 text-stone-800">
          <span id="count-label">該当件数：</span>
          <output role="status" aria-label="該当件数" class="font-semibold text-stone-900">
            {visible.length}件
          </output>
        </p>
      </section>

      {visible.length === 0 && (
        <section
          id="empty"
          aria-label="該当なし"
          class="mt-8 rounded-2xl border border-dashed border-stone-400 p-6 text-center"
        >
          <p class="text-stone-800">条件に合う豆は見つかりませんでした</p>
          <button
            type="button"
            onClick={reset}
            class="mt-4 rounded-full bg-amber-900 px-5 py-2 font-semibold text-white hover:bg-amber-950 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
          >
            条件をリセット
          </button>
        </section>
      )}

      <section id="list" aria-label="豆のカード一覧" class="mt-8">
        <ul class="grid list-none gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((b) => (
            <li key={b.slug}>
              <article class="flex h-full flex-col rounded-2xl border border-stone-300 bg-white p-5 shadow-sm">
                <h2 class="text-xl font-bold text-stone-900">{b.name}</h2>
                <dl class="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                  <dt class="text-stone-600">産地の国</dt>
                  <dd class="text-stone-900">{b.country}</dd>
                  <dt class="text-stone-600">焙煎度</dt>
                  <dd class="text-stone-900">{b.roast}</dd>
                  <dt class="text-stone-600">味の特徴</dt>
                  <dd class="text-stone-900">{b.notes.join('・')}</dd>
                  <dt class="text-stone-600">100gあたり</dt>
                  <dd class="text-stone-900">{yen.format(b.pricePer100g)}円</dd>
                </dl>
                <p class="mt-auto pt-4">
                  <a
                    href={`/beans/${b.slug}/`}
                    class="font-semibold text-amber-900 underline underline-offset-4 hover:text-amber-950 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
                  >
                    {b.name}の詳細を見る
                  </a>
                </p>
              </article>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
