import equipmentData from '../../spec/data/equipment.json';

export interface Equipment {
  id: string;
  name: string;
  category: string;
  available: boolean;
  location: string;
  spec: string;
  note: string;
  borrower?: string;
  returnDue?: string;
}

export interface Reservation {
  id: string;
  start: string;
  end: string;
}

export const equipment: Equipment[] = equipmentData as Equipment[];

export const CATEGORIES = ['ノートPC', 'カメラ', 'プロジェクター', 'タブレット'] as const;

const KEY = 'karimono-desk:reservations';

export function loadReservations(): Reservation[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is Reservation =>
        typeof r === 'object' &&
        r !== null &&
        typeof (r as Reservation).id === 'string' &&
        typeof (r as Reservation).start === 'string' &&
        typeof (r as Reservation).end === 'string',
    );
  } catch {
    return [];
  }
}

export function saveReservations(list: Reservation[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable: the prototype keeps working for this page only */
  }
}

export function addReservation(r: Reservation): void {
  const list = loadReservations().filter((x) => x.id !== r.id);
  list.push(r);
  saveReservations(list);
}

export function removeReservation(id: string): void {
  saveReservations(loadReservations().filter((x) => x.id !== id));
}

export function findEquipment(id: string): Equipment | undefined {
  return equipment.find((e) => e.id === id);
}

export type Status = 'ok' | 'out' | 'mine';

export function statusOf(e: Equipment, reservedIds: Set<string>): Status {
  if (!e.available) return 'out';
  if (reservedIds.has(e.id)) return 'mine';
  return 'ok';
}

export const STATUS_LABEL: Record<Status, string> = {
  ok: '貸し出し可',
  out: '貸し出し中',
  mine: '予約済み',
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isValidDate(value: string): boolean {
  const m = DATE_RE.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

export function validateRange(start: string, end: string): string | null {
  const s = start.trim();
  const e = end.trim();
  if (!s) return '貸出日を入力してください';
  if (!isValidDate(s)) return '貸出日は 2027-01-15 のような形式で入力してください';
  if (!e) return '返却日を入力してください';
  if (!isValidDate(e)) return '返却日は 2027-01-15 のような形式で入力してください';
  if (e < s) return '返却日は貸出日と同じ日か、それより後の日付にしてください';
  return null;
}

export function formatCount(n: number): string {
  return `${new Intl.NumberFormat('ja-JP').format(n)}件`;
}
