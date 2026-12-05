/** Fisher-Yatesで並べ替えた新しい配列を返す（元の配列は変更しない）。i = n-1 から 1 まで、j = floor(randoms[n-1-i] × (i+1)) を求めて位置iとjを入れ替える。randomsは0以上1未満の値をn-1個以上渡す（本番はMath.randomで作った配列、テストは固定値）。 */
export function shuffle<T>(items: T[], randoms: number[]): T[] {
  const n = items.length;
  if (randoms.length < Math.max(0, n - 1)) {
    throw new Error('randomsの数が足りません');
  }
  const result = items.slice();
  for (let i = n - 1; i >= 1; i--) {
    const j = Math.floor(randoms[n - 1 - i] * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

/** 4つの選択肢をshuffleと同じ手順で並べ替え、正解が移動した先の番号を一緒に返す。 */
export function shuffleChoices(
  choices: string[],
  answerIndex: number,
  randoms: number[],
): { choices: string[]; answerIndex: number } {
  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3) {
    throw new Error('正解の番号は0〜3で指定してください');
  }
  const order = shuffle(
    choices.map((_, i) => i),
    randoms,
  );
  return {
    choices: order.map((i) => choices[i]),
    answerIndex: order.indexOf(answerIndex),
  };
}

/** カテゴリで問題を絞り込む。カテゴリ名「all」のときは全問をそのまま返す。該当する問題が0件ならエラー。 */
export function pickQuestions<Q extends { category: string }>(questions: Q[], category: string): Q[] {
  const picked = category === 'all' ? questions.slice() : questions.filter((q) => q.category === category);
  if (picked.length === 0) {
    throw new Error('該当する問題がありません');
  }
  return picked;
}

/** 選んだ選択肢の番号（0〜3）が正解の番号と同じならtrue。 */
export function judgeAnswer(choiceIndex: number, answerIndex: number): boolean {
  if (!Number.isInteger(choiceIndex) || choiceIndex < 0 || choiceIndex > 3) {
    throw new Error('選択肢の番号は0〜3で指定してください');
  }
  return choiceIndex === answerIndex;
}

/** スコアアタックが終了するか。間違えたとき、または出題数ぶんすべて答え終えたときにtrue。answeredは今の問題を含めた回答数。 */
export function isFinished(correct: boolean, answered: number, total: number): boolean {
  if (answered < 1) {
    throw new Error('回答数は1以上で指定してください');
  }
  return !correct || answered >= total;
}

/** 正解数に応じた褒め言葉の段階。scoreがtotalと同じなら"perfect"（全問正解）。それ以外は 0〜9→1、10〜49→2、50〜99→3、100〜199→4、200以上→5。 */
export function praiseLevel(score: number, total: number): 1 | 2 | 3 | 4 | 5 | 'perfect' {
  if (score < 0 || score > total) {
    throw new Error('正解数は0以上、出題数以下で指定してください');
  }
  if (score === total) return 'perfect';
  if (score < 10) return 1;
  if (score < 50) return 2;
  if (score < 100) return 3;
  if (score < 200) return 4;
  return 5;
}
