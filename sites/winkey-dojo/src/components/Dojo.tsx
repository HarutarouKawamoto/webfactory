import { useEffect, useRef, useState } from 'preact/hooks';
import data from '../../../../briefs/data/winkey-dojo.questions.json';
import { isFinished, judgeAnswer, pickQuestions, praiseLevel, shuffle, shuffleChoices } from '../lib/quiz';

interface RawQuestion {
  id: number;
  category: string;
  question_type: string;
  question: string;
  choices: string[];
  answer_index: number;
  answer: string;
  shortcut_key: string;
  explanation: string;
}

interface Card {
  q: RawQuestion;
  choices: string[];
  answerIndex: number;
}

const QUESTIONS = data.questions as RawQuestion[];
const CATEGORIES = data.categories as { name: string; count: number }[];
const fmt = new Intl.NumberFormat('ja-JP');

const PRAISE: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: '入門おめでとう！キーボードはまだ君の味方になりたがっている',
  2: '10問突破！指先がショートカットを覚え始めた。マウスが寂しそうに君を見ている',
  3: '50問超え！君の指はもはや高性能ショートカットエンジンだ',
  4: '100問超え！パソコンは君の体の一部だ。電源ボタンも君に敬礼している',
  5: '200問超え！キーボードが君に弟子入りを志願している。師範と呼ばせてくれ',
};
const PERFECT = '全問正解！君こそWinKeyの神、道場にもう教えることはない';

const rands = (n: number) => Array.from({ length: n }, () => Math.random());

function buildDeck(category: string, fixed: boolean): Card[] {
  const picked = pickQuestions(QUESTIONS, category);
  if (fixed) {
    return picked.map((q) => ({ q, choices: q.choices, answerIndex: q.answer_index }));
  }
  return shuffle(picked, rands(picked.length)).map((q) => {
    const s = shuffleChoices(q.choices, q.answer_index, rands(q.choices.length));
    return { q, choices: s.choices, answerIndex: s.answerIndex };
  });
}

type Phase = 'start' | 'question' | 'feedback' | 'result';

export default function Dojo() {
  const [phase, setPhase] = useState<Phase>('start');
  const [category, setCategory] = useState('all');
  const [fixed, setFixed] = useState(false);
  const [deck, setDeck] = useState<Card[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState(-1);
  const [missed, setMissed] = useState<Card | null>(null);

  const total = phase === 'start' ? pickQuestions(QUESTIONS, category).length : deck.length;
  const card = deck[index];
  const wasCorrect = phase === 'feedback' && picked === card?.answerIndex;
  const finishing = phase === 'feedback' && isFinished(wasCorrect, index + 1, deck.length);

  const questionRef = useRef<HTMLHeadingElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const resultRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (phase === 'question') questionRef.current?.focus();
    if (phase === 'feedback') nextRef.current?.focus();
    if (phase === 'result') resultRef.current?.focus();
  }, [phase, index]);

  function start() {
    setDeck(buildDeck(category, fixed));
    setIndex(0);
    setScore(0);
    setPicked(-1);
    setMissed(null);
    setPhase('question');
  }

  function answer(i: number) {
    if (phase !== 'question') return;
    const ok = judgeAnswer(i, card.answerIndex);
    setPicked(i);
    if (ok) setScore(score + 1);
    else setMissed(card);
    setPhase('feedback');
  }

  function next() {
    setIndex(index + 1);
    setPicked(-1);
    setPhase('question');
  }

  if (phase === 'start') {
    return (
      <section id="start" class="panel" aria-labelledby="start-h">
        <h2 id="start-h" class="panel-title">
          道場に入る
        </h2>
        <p class="lede">4択に答え続けろ。1問でも間違えたら、そこで終了。</p>
        <div class="field">
          <label for="category">カテゴリ</label>
          <select
            id="category"
            value={category}
            onChange={(e) => setCategory((e.currentTarget as HTMLSelectElement).value)}
          >
            <option value="all">すべてのカテゴリ</option>
            {CATEGORIES.map((c) => (
              <option value={c.name} key={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div class="check">
          <input
            id="fixed"
            type="checkbox"
            checked={fixed}
            onChange={(e) => setFixed((e.currentTarget as HTMLInputElement).checked)}
          />
          <label for="fixed">出題順を固定する（練習用）</label>
        </div>
        <div class="count-row">
          <span class="count-label">出題数</span>
          <output role="status" aria-label="出題数" class="count-num">
            {fmt.format(total)}問
          </output>
        </div>
        <button type="button" class="key key-go" onClick={start}>
          スタート
        </button>
      </section>
    );
  }

  if (phase === 'result') {
    const level = praiseLevel(score, deck.length);
    return (
      <section id="result" class="panel" aria-labelledby="result-h">
        <h2 id="result-h" class="panel-title" tabIndex={-1} ref={resultRef}>
          結果
        </h2>
        <div class="score-row">
          <output role="status" aria-label="最終スコア" class="score-num">
            {fmt.format(score)}問正解
          </output>
        </div>
        {level === 'perfect' ? (
          <p class="praise praise-perfect" role="status" aria-label="全問正解コメント">
            {PERFECT}
          </p>
        ) : (
          <>
            <p class="praise" role="status" aria-label="褒め言葉">
              {PRAISE[level]}
            </p>
            {missed && (
              <div class="missed">
                <p class="missed-label">間違えた問題</p>
                <p class="missed-q">{missed.q.question}</p>
                <p class="key-line" role="status" aria-label="間違えた問題の正しいキー">
                  {missed.q.shortcut_key}
                </p>
              </div>
            )}
          </>
        )}
        <button type="button" class="key key-go" onClick={start}>
          もう一度Try
        </button>
        <button type="button" class="link-btn" onClick={() => setPhase('start')}>
          カテゴリを選び直す
        </button>
      </section>
    );
  }

  const answered = phase === 'feedback';
  const pct = Math.round(((index + (answered ? 1 : 0)) / deck.length) * 100);

  return (
    <>
      <section id="question" class="panel" aria-labelledby="q-h">
        <div class="hud">
          <div class="hud-cell">
            <span class="hud-label">進行状況</span>
            <output role="status" aria-label="進行状況" class="hud-val">
              {index + 1} / {deck.length}問目
            </output>
          </div>
          <div class="hud-cell hud-score">
            <span class="hud-label">正解数</span>
            <output role="status" aria-label="正解数" class="hud-big">
              {score}
            </output>
          </div>
        </div>
        <svg class="meter" viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <rect width="100" height="4" class="meter-bg" />
          <rect width={pct} height="4" class="meter-fg" />
        </svg>
        <h2 id="q-h" class="question" tabIndex={-1} ref={questionRef}>
          {card.q.question}
        </h2>
        <section class="choices" aria-label="選択肢">
          {card.choices.map((c, i) => {
            const state = !answered ? '' : i === card.answerIndex ? 'is-right' : i === picked ? 'is-wrong' : 'is-dim';
            return (
              <button
                type="button"
                key={i}
                class={`key key-choice ${state}`}
                disabled={answered}
                onClick={() => answer(i)}
              >
                {c}
              </button>
            );
          })}
        </section>
      </section>

      {answered && (
        <section id="feedback" class={`panel feedback ${wasCorrect ? 'fb-ok' : 'fb-ng'}`} aria-labelledby="fb-h">
          <h2 id="fb-h" class="panel-title">
            判定
          </h2>
          <output role="status" aria-label="判定" class="verdict">
            {wasCorrect ? '正解！' : '不正解'}
          </output>
          <p class="key-label">正しいキー</p>
          <output role="status" aria-label="正しいキー" class="key-line">
            {card.q.shortcut_key}
          </output>
          {card.q.answer !== card.q.shortcut_key && <p class="answer-note">答え：{card.q.answer}</p>}
          <p class="explain">{card.q.explanation}</p>
          {finishing ? (
            <button type="button" class="key key-go" ref={nextRef} onClick={() => setPhase('result')}>
              結果を見る
            </button>
          ) : (
            <button type="button" class="key key-go" ref={nextRef} onClick={next}>
              次の問題へ
            </button>
          )}
        </section>
      )}
    </>
  );
}
