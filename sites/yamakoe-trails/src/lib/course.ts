export const SITE_TITLE = 'やまこえ 低山トレイル図鑑';

export const DIFFICULTIES = ['やさしい', 'ふつう', 'しっかり'] as const;
export const AREAS = ['霧原高原', '千鳥浜丘陵', '笹目渓谷'] as const;

export interface Course {
  slug: string;
  name: string;
  area: string;
  difficulty: string;
  distanceKm: number;
  ascentM: number;
  durationMin: number;
  summary: string;
  elevationProfile: string[];
  stops: string[];
}

const intFmt = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 0, useGrouping: false });
const kmFmt = new Intl.NumberFormat('ja-JP', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function formatKm(km: number): string {
  return `${kmFmt.format(km)}km`;
}

export function formatM(m: number): string {
  return `${intFmt.format(m)}m`;
}

export function formatDuration(min: number): string {
  if (min < 60) return `${min}分`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m === 0 ? `${h}時間` : `${h}時間${m}分`;
}

/** 難しさの段階（1〜3）。 */
export function difficultyLevel(d: string): number {
  const i = (DIFFICULTIES as readonly string[]).indexOf(d);
  return i < 0 ? 1 : i + 1;
}

export interface ProfilePoint {
  km: number;
  m: number;
}

export function parseProfile(profile: string[]): ProfilePoint[] {
  return profile.map((s) => {
    const [km, m] = s.split(':');
    return { km: Number(km), m: Number(m) };
  });
}
