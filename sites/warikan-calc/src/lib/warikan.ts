/** 均等割り。perPerson = total÷people を unit（1・10・100）の倍数に切り上げた整数円、change = perPerson×people−total（集めすぎた額）。合計金額が負なら「合計金額は0円以上で入力してください」、人数が1以上の整数でなければ「人数は1人以上の整数で入力してください」、unit が1・10・100以外なら「端数の単位は1円・10円・100円から選んでください」をメッセージにした Error を投げる。複数が不正なときは合計金額→人数→単位の順で最初の1件だけを投げる。 */
export function splitEvenly(total: number, people: number, unit: number): { perPerson: number; change: number } {
  void [total, people, unit];
  throw new Error('not implemented: splitEvenly');
}

/** 幹事多めモード。othersPay = total÷people を unit の倍数に切り捨てた整数円（幹事以外の1人あたり）、organizerPay = total − othersPay×(people−1)（不足分を含む幹事の支払額）。入力チェックとエラーメッセージは splitEvenly と同じ。 */
export function splitWithOrganizer(total: number, people: number, unit: number): { othersPay: number; organizerPay: number } {
  void [total, people, unit];
  throw new Error('not implemented: splitWithOrganizer');
}

/** 整数円を3桁区切り（ja-JP）にして末尾に「円」を付ける。 */
export function formatYen(amount: number): string {
  void [amount];
  throw new Error('not implemented: formatYen');
}
