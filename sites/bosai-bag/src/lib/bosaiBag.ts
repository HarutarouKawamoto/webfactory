/** 必要量の計算。people = adults+children+infants。waterL = people×3×days + infants×1×days、meals = people×3×days、petWaterL = pets×0.5×days、petMeals = pets×2×days。チェック順に最初の1件だけ Error を投げる: adults・children・infants のどれかが0以上の整数でない →「人数は0以上の整数で入力してください」、people が0 →「人数の合計が0人です。1人以上を入力してください」、pets が0以上の整数でない →「ペットの数は0以上の整数で入力してください」、days が3か7でない →「備える日数は3日か7日を選んでください」。 */
export function calcSupplies(input: { adults: number; children: number; infants: number; pets: number; days: number }): { waterL: number; meals: number; petWaterL: number; petMeals: number } {
  void [input];
  throw new Error('not implemented: calcSupplies');
}

/** 表示するチェックリストの品目名を順に返す。基本は「飲料水」「非常食」「懐中電灯」「モバイルバッテリー」「救急セット」「常備薬」「携帯トイレ」「現金」の8品目。pets が1以上なら末尾に「ペット用の水」「ペット用の食料」を足す。 */
export function checklistItems(pets: number): string[] {
  void [pets];
  throw new Error('not implemented: checklistItems');
}

/** items のうち checked に含まれないものの数。items に無い名前（例: ペットを0匹に戻したあとのペット用品目）が checked にあっても数えない。 */
export function remainingCount(items: string[], checked: string[]): number {
  void [items, checked];
  throw new Error('not implemented: remainingCount');
}

/** 数値を ja-JP の3桁区切り（小数は必要な桁だけ）にし、単位（「L」「食」）を直後に付ける。 */
export function formatAmount(value: number, unit: string): string {
  void [value, unit];
  throw new Error('not implemented: formatAmount');
}
