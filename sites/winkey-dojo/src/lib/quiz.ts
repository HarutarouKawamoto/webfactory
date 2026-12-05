/** Fisher-Yatesで並べ替えた新しい配列を返す（元の配列は変更しない）。i = n-1 から 1 まで、j = floor(randoms[n-1-i] × (i+1)) を求めて位置iとjを入れ替える。randomsは0以上1未満の値をn-1個以上渡す（本番はMath.randomで作った配列、テストは固定値）。 */
export function shuffle<T>(items: T[], randoms: number[]): T[] {
  void [items, randoms];
  throw new Error('not implemented: shuffle');
}

/** 4つの選択肢をshuffleと同じ手順で並べ替え、正解が移動した先の番号を一緒に返す。 */
export function shuffleChoices(choices: string[], answerIndex: number, randoms: number[]): { choices: string[]; answerIndex: number } {
  void [choices, answerIndex, randoms];
  throw new Error('not implemented: shuffleChoices');
}

/** カテゴリで問題を絞り込む。カテゴリ名「all」のときは全問をそのまま返す。該当する問題が0件ならエラー。 */
export function pickQuestions<Q extends { category: string }>(questions: Q[], category: string): Q[] {
  void [questions, category];
  throw new Error('not implemented: pickQuestions');
}

/** 選んだ選択肢の番号（0〜3）が正解の番号と同じならtrue。 */
export function judgeAnswer(choiceIndex: number, answerIndex: number): boolean {
  void [choiceIndex, answerIndex];
  throw new Error('not implemented: judgeAnswer');
}

/** スコアアタックが終了するか。間違えたとき、または出題数ぶんすべて答え終えたときにtrue。answeredは今の問題を含めた回答数。 */
export function isFinished(correct: boolean, answered: number, total: number): boolean {
  void [correct, answered, total];
  throw new Error('not implemented: isFinished');
}

/** 正解数に応じた褒め言葉の段階。scoreがtotalと同じなら"perfect"（全問正解）。それ以外は 0〜9→1、10〜49→2、50〜99→3、100〜199→4、200以上→5。 */
export function praiseLevel(score: number, total: number): 1 | 2 | 3 | 4 | 5 | "perfect" {
  void [score, total];
  throw new Error('not implemented: praiseLevel');
}
