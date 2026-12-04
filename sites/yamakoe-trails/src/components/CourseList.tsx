import { useState } from 'preact/hooks';
import DifficultyMeter from './DifficultyMeter';
import {
  AREAS,
  DIFFICULTIES,
  difficultyLevel,
  formatDuration,
  formatKm,
  formatM,
  parseProfile,
  type Course,
} from '../lib/course';

const ALL = 'すべて';
const SORTS = ['おすすめ順', '所要時間が短い順', '登りが少ない順'] as const;
type Sort = (typeof SORTS)[number];

interface Props {
  courses: Course[];
}

/* 全コース共通の縮尺で描く小さな断面図（距離と高さを見比べられるように） */
const MAX_KM = 12.5;
const MAX_M = 1100;
const RW = 160;
const RH = 44;

function reliefPath(course: Course): { line: string; area: string } {
  const pts = parseProfile(course.elevationProfile).map(
    (p) => [(p.km / MAX_KM) * RW, RH - (p.m / MAX_M) * (RH - 4)] as const,
  );
  const line = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  const area = `${line} L${last[0].toFixed(1)} ${RH} L0 ${RH} Z`;
  return { line, area };
}

function Relief({ course }: { course: Course }) {
  const { line, area } = reliefPath(course);
  return (
    <svg
      viewBox={`0 0 ${RW} ${RH}`}
      width="100%"
      height={RH}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      class="block max-w-[160px]"
    >
      <line x1="0" y1={RH - 0.5} x2={RW} y2={RH - 0.5} stroke="var(--color-line)" stroke-width="1" />
      <path d={area} fill="var(--color-moss-soft)" />
      <path d={line} fill="none" stroke="var(--color-moss)" stroke-width="1.5" stroke-linejoin="round" />
    </svg>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div class="min-w-0">
      <p class="text-xs text-muted">{label}</p>
      <p class="num text-lg font-semibold leading-tight sm:text-xl">
        <span>{value}</span>
      </p>
    </div>
  );
}

function selectClass() {
  return 'w-full appearance-none rounded-sm border border-muted bg-sheet py-2 pr-9 pl-3 text-base text-ink focus-visible:border-marker';
}

export default function CourseList({ courses }: Props) {
  const [difficulty, setDifficulty] = useState<string>(ALL);
  const [area, setArea] = useState<string>(ALL);
  const [sort, setSort] = useState<Sort>('おすすめ順');

  const filtered = courses.filter(
    (c) => (difficulty === ALL || c.difficulty === difficulty) && (area === ALL || c.area === area),
  );
  const shown =
    sort === '所要時間が短い順'
      ? [...filtered].sort((a, b) => a.durationMin - b.durationMin)
      : sort === '登りが少ない順'
        ? [...filtered].sort((a, b) => a.ascentM - b.ascentM)
        : filtered;

  const sortText = shown.length > 0 ? `${sort}で表示中（先頭：${shown[0].name}）` : `${sort}で表示中（該当なし）`;

  const reset = () => {
    setDifficulty(ALL);
    setArea(ALL);
  };

  const chevron = (
    <svg
      viewBox="0 0 12 8"
      width="12"
      height="8"
      aria-hidden="true"
      focusable="false"
      class="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted"
    >
      <path d="M1 1l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.6" />
    </svg>
  );

  return (
    <div>
      <section aria-labelledby="filters-title" class="border-y-2 border-ink bg-sheet px-4 py-5 sm:px-6">
        <h2 id="filters-title" class="mb-3 text-lg font-semibold">
          条件で絞り込む
        </h2>
        <div class="grid gap-4 sm:grid-cols-3">
          <div>
            <label for="f-difficulty" class="mb-1 block text-sm font-semibold">
              難しさ
            </label>
            <div class="relative">
              <select
                id="f-difficulty"
                class={selectClass()}
                value={difficulty}
                onChange={(e) => setDifficulty((e.currentTarget as HTMLSelectElement).value)}
              >
                {[ALL, ...DIFFICULTIES].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              {chevron}
            </div>
          </div>
          <div>
            <label for="f-area" class="mb-1 block text-sm font-semibold">
              エリア
            </label>
            <div class="relative">
              <select
                id="f-area"
                class={selectClass()}
                value={area}
                onChange={(e) => setArea((e.currentTarget as HTMLSelectElement).value)}
              >
                {[ALL, ...AREAS].map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              {chevron}
            </div>
          </div>
          <div>
            <label for="f-sort" class="mb-1 block text-sm font-semibold">
              並び順
            </label>
            <div class="relative">
              <select
                id="f-sort"
                class={selectClass()}
                value={sort}
                onChange={(e) => setSort((e.currentTarget as HTMLSelectElement).value as Sort)}
              >
                {SORTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {chevron}
            </div>
          </div>
        </div>

        <div class="mt-5 flex flex-wrap items-end gap-x-6 gap-y-2 border-t border-line pt-4">
          <p class="flex items-baseline gap-2">
            <span class="text-sm text-muted">表示中のコース</span>
            <output role="status" aria-label="表示中の件数" class="num font-serif text-3xl font-bold text-marker">
              {`${shown.length}件`}
            </output>
          </p>
          <p class="text-sm text-muted">
            <output role="status" aria-label="並べ替えの結果" class="text-ink">
              {sortText}
            </output>
          </p>
        </div>
      </section>

      {shown.length === 0 ? (
        <div class="mt-8 border border-dashed border-muted bg-sheet px-6 py-10 text-center">
          <p class="mb-4 font-serif text-lg">条件に合うコースはありません</p>
          <button
            type="button"
            onClick={reset}
            class="rounded-sm border-2 border-moss bg-moss px-5 py-2 font-semibold text-sheet hover:bg-ink"
          >
            条件をリセット
          </button>
        </div>
      ) : (
        <ol class="mt-2" aria-label="コース一覧">
          {shown.map((c) => {
            const level = difficultyLevel(c.difficulty);
            const id = `course-${c.slug}`;
            return (
              <li key={c.slug} class="border-b border-line">
                <article
                  aria-labelledby={id}
                  class="grid gap-x-6 gap-y-3 py-5 sm:px-2 md:grid-cols-[minmax(0,1.2fr)_160px_minmax(0,1.4fr)] md:items-center"
                >
                  <div class="min-w-0">
                    <p class="mb-1 flex flex-wrap items-center gap-2 text-sm">
                      <span class="rounded-sm bg-tint px-2 py-0.5 text-ink">{c.area}</span>
                    </p>
                    <h2 id={id} class="text-xl font-bold sm:text-2xl">
                      {c.name}
                    </h2>
                    <p class="mt-1 flex items-center gap-2 text-sm">
                      <DifficultyMeter level={level} />
                      <span class="font-semibold text-marker">{c.difficulty}</span>
                    </p>
                  </div>
                  <Relief course={c} />
                  <div class="grid gap-3">
                    <div class="grid grid-cols-3 gap-3">
                      <Stat label="距離" value={formatKm(c.distanceKm)} />
                      <Stat label="登りの合計" value={formatM(c.ascentM)} />
                      <Stat label="所要時間" value={formatDuration(c.durationMin)} />
                    </div>
                    <a
                      href={`/courses/${c.slug}/`}
                      class="justify-self-start text-sm font-semibold underline decoration-1 hover:text-marker"
                    >
                      {`${c.name}の詳細を見る`}
                      <span aria-hidden="true"> →</span>
                    </a>
                  </div>
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
