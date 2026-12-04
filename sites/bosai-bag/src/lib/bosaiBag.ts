export const PEOPLE_ERROR = '人数は0以上の整数で入力してください';
export const ZERO_PEOPLE_ERROR = '人数の合計が0人です。1人以上を入力してください';
export const PET_ERROR = 'ペットの数は0以上の整数で入力してください';
export const DAYS_ERROR = '備える日数は3日か7日を選んでください';

/** 1人1日あたりの水（L） */
export const WATER_PER_PERSON = 3;
/** 乳幼児1人1日あたりのミルク用の水（L） */
export const MILK_WATER_PER_INFANT = 1;
/** 1人1日あたりの食事（食） */
export const MEALS_PER_PERSON = 3;
/** ペット1匹1日あたりの水（L） */
export const WATER_PER_PET = 0.5;
/** ペット1匹1日あたりの食事（食） */
export const MEALS_PER_PET = 2;

const BASE_ITEMS = [
  '飲料水',
  '非常食',
  '懐中電灯',
  'モバイルバッテリー',
  '救急セット',
  '常備薬',
  '携帯トイレ',
  '現金',
] as const;
const PET_ITEMS = ['ペット用の水', 'ペット用の食料'] as const;

function isCount(n: number): boolean {
  return Number.isInteger(n) && n >= 0;
}

/** 必要量の計算。people = adults+children+infants。waterL = people×3×days + infants×1×days、meals = people×3×days、petWaterL = pets×0.5×days、petMeals = pets×2×days。チェック順に最初の1件だけ Error を投げる: adults・children・infants のどれかが0以上の整数でない →「人数は0以上の整数で入力してください」、people が0 →「人数の合計が0人です。1人以上を入力してください」、pets が0以上の整数でない →「ペットの数は0以上の整数で入力してください」、days が3か7でない →「備える日数は3日か7日を選んでください」。 */
export function calcSupplies(input: {
  adults: number;
  children: number;
  infants: number;
  pets: number;
  days: number;
}): { waterL: number; meals: number; petWaterL: number; petMeals: number } {
  const { adults, children, infants, pets, days } = input;
  if (![adults, children, infants].every(isCount)) throw new Error(PEOPLE_ERROR);
  const people = adults + children + infants;
  if (people === 0) throw new Error(ZERO_PEOPLE_ERROR);
  if (!isCount(pets)) throw new Error(PET_ERROR);
  if (days !== 3 && days !== 7) throw new Error(DAYS_ERROR);
  return {
    waterL: people * WATER_PER_PERSON * days + infants * MILK_WATER_PER_INFANT * days,
    meals: people * MEALS_PER_PERSON * days,
    petWaterL: pets * WATER_PER_PET * days,
    petMeals: pets * MEALS_PER_PET * days,
  };
}

/** 表示するチェックリストの品目名を順に返す。基本は「飲料水」「非常食」「懐中電灯」「モバイルバッテリー」「救急セット」「常備薬」「携帯トイレ」「現金」の8品目。pets が1以上なら末尾に「ペット用の水」「ペット用の食料」を足す。 */
export function checklistItems(pets: number): string[] {
  return pets >= 1 ? [...BASE_ITEMS, ...PET_ITEMS] : [...BASE_ITEMS];
}

/** items のうち checked に含まれないものの数。items に無い名前（例: ペットを0匹に戻したあとのペット用品目）が checked にあっても数えない。 */
export function remainingCount(items: string[], checked: string[]): number {
  const done = new Set(checked);
  return items.filter((item) => !done.has(item)).length;
}

const formatter = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 2 });

/** 数値を ja-JP の3桁区切り（小数は必要な桁だけ）にし、単位（「L」「食」）を直後に付ける。 */
export function formatAmount(value: number, unit: string): string {
  return `${formatter.format(value)}${unit}`;
}
