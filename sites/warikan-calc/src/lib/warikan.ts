export const TOTAL_ERROR = '合計金額は0円以上で入力してください';
export const PEOPLE_ERROR = '人数は1人以上の整数で入力してください';
export const UNIT_ERROR = '端数の単位は1円・10円・100円から選んでください';

const UNITS = [1, 10, 100] as const;

/** 合計金額として不正なら理由文、正しければ null。 */
export function totalError(total: number): string | null {
  return Number.isFinite(total) && total >= 0 ? null : TOTAL_ERROR;
}

/** 人数として不正なら理由文、正しければ null。 */
export function peopleError(people: number): string | null {
  return Number.isInteger(people) && people >= 1 ? null : PEOPLE_ERROR;
}

function validate(total: number, people: number, unit: number): void {
  const message =
    totalError(total) ?? peopleError(people) ?? ((UNITS as readonly number[]).includes(unit) ? null : UNIT_ERROR);
  if (message) throw new Error(message);
}

/** 均等割り。perPerson = total÷people を unit（1・10・100）の倍数に切り上げた整数円、change = perPerson×people−total（集めすぎた額）。合計金額が負なら「合計金額は0円以上で入力してください」、人数が1以上の整数でなければ「人数は1人以上の整数で入力してください」、unit が1・10・100以外なら「端数の単位は1円・10円・100円から選んでください」をメッセージにした Error を投げる。複数が不正なときは合計金額→人数→単位の順で最初の1件だけを投げる。 */
export function splitEvenly(total: number, people: number, unit: number): { perPerson: number; change: number } {
  validate(total, people, unit);
  const perPerson = Math.ceil(total / (people * unit)) * unit;
  return { perPerson, change: perPerson * people - total };
}

/** 幹事多めモード。othersPay = total÷people を unit の倍数に切り捨てた整数円（幹事以外の1人あたり）、organizerPay = total − othersPay×(people−1)（不足分を含む幹事の支払額）。入力チェックとエラーメッセージは splitEvenly と同じ。 */
export function splitWithOrganizer(
  total: number,
  people: number,
  unit: number,
): { othersPay: number; organizerPay: number } {
  validate(total, people, unit);
  const othersPay = Math.floor(total / (people * unit)) * unit;
  return { othersPay, organizerPay: total - othersPay * (people - 1) };
}

const yen = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 0 });

/** 整数円を3桁区切り（ja-JP）にして末尾に「円」を付ける。 */
export function formatYen(amount: number): string {
  return `${yen.format(amount)}円`;
}
