// ダミーデータ（すべて架空）。実際の録音・文字起こし・AI要約は行わない。

export const COMPANY = '株式会社ヒナタ工房';

export interface Utterance {
  speaker: string;
  text: string;
}

export interface Meeting {
  id: string;
  title: string;
  date: string;
  participants: string[];
  summary: string;
  transcript: Utterance[];
  decisions: string[];
}

export const meetings: Meeting[] = [
  {
    id: 'm-01',
    title: '新製品企画会議',
    date: '2026/11/30',
    participants: ['高瀬 美里', '森下 航', '早川 千尋'],
    summary:
      '新製品「ソラミボード」の発売時期と価格を議論した。2027年4月に発売し、価格は税込9,800円とすることで合意した。',
    transcript: [
      { speaker: '高瀬 美里', text: '発売は年度初めの4月が良いと考えています。' },
      { speaker: '森下 航', text: '4月なら試作機の量産準備が間に合います。' },
      { speaker: '早川 千尋', text: '価格は1万円を切ると営業しやすいです。' },
      { speaker: '高瀬 美里', text: 'では税込9,800円で進めましょう。' },
    ],
    decisions: ['2027年4月に発売する', '価格は税込9,800円とする'],
  },
  {
    id: 'm-02',
    title: '週次開発定例',
    date: '2026/11/27',
    participants: ['森下 航', '高瀬 美里'],
    summary:
      '今週の開発進捗と不具合の状況を確認した。テスト環境を最新版に更新し、不具合一覧を整理してから次のリリース判断を行うことにした。',
    transcript: [
      { speaker: '森下 航', text: '今週は同期機能の改修が完了しました。' },
      { speaker: '高瀬 美里', text: '不具合の件数はどのくらい残っていますか。' },
      { speaker: '森下 航', text: '軽微なものが6件です。一覧に整理します。' },
      { speaker: '高瀬 美里', text: 'テスト環境も先に更新しておきましょう。' },
    ],
    decisions: ['次回リリースは不具合一覧の整理後に判断する', 'テスト環境を最新版にそろえる'],
  },
  {
    id: 'm-03',
    title: '顧客ヒアリング振り返り',
    date: '2026/11/25',
    participants: ['早川 千尋', '佐伯 遥', '高瀬 美里'],
    summary:
      '3社への顧客ヒアリングの結果を共有した。議事録の共有機能への要望が多く、来期の優先課題として検討することで一致した。',
    transcript: [
      { speaker: '早川 千尋', text: '3社とも共有機能への関心が高かったです。' },
      { speaker: '佐伯 遥', text: '承認フローとの連携を求める声もありました。' },
      { speaker: '高瀬 美里', text: '共有機能を来期の優先課題として検討しましょう。' },
    ],
    decisions: ['共有機能を来期の優先課題として検討する'],
  },
  {
    id: 'm-04',
    title: '採用計画ミーティング',
    date: '2026/11/20',
    participants: ['野村 拓真', '高瀬 美里', '佐伯 遥'],
    summary: '来年度の採用計画を確認した。エンジニア2名の採用を目標とし、求人票を見直したうえで12月中に面接を始める。',
    transcript: [
      { speaker: '野村 拓真', text: '来年度はエンジニアを2名採用したいです。' },
      { speaker: '高瀬 美里', text: '求人票の内容が古いので見直しが必要ですね。' },
      { speaker: '佐伯 遥', text: '面接には現場のメンバーも参加します。' },
    ],
    decisions: ['エンジニア2名の採用を目標とする', '12月中に面接を開始する'],
  },
  {
    id: 'm-05',
    title: 'Q1予算レビュー',
    date: '2026/11/18',
    participants: ['高瀬 美里', '野村 拓真', '早川 千尋'],
    summary: '第1四半期の予算案をレビューした。広告費は実績を確認してから配分を決め、予算申請書は今月中に提出する。',
    transcript: [
      { speaker: '高瀬 美里', text: '予算申請書は今月中に提出します。' },
      { speaker: '野村 拓真', text: '広告費は前期の実績を集計してから決めたいです。' },
      { speaker: '早川 千尋', text: '次回までに議題を集めておきます。' },
    ],
    decisions: ['予算申請書を今月中に提出する', '広告費の配分は実績集計後に決める'],
  },
];

export function getMeeting(id: string): Meeting {
  const meeting = meetings.find((m) => m.id === id);
  if (!meeting) throw new Error(`unknown meeting: ${id}`);
  return meeting;
}

export interface Todo {
  id: string;
  title: string;
  assignee: string;
  meetingId: string;
  done: boolean;
}

export const todos: Todo[] = [
  { id: 't-01', title: '試作機の見積もりを取得する', assignee: '森下 航', meetingId: 'm-01', done: false },
  { id: 't-02', title: '価格案の比較表を作る', assignee: '高瀬 美里', meetingId: 'm-01', done: false },
  { id: 't-03', title: '発売スケジュール案を共有する', assignee: '高瀬 美里', meetingId: 'm-01', done: true },
  { id: 't-04', title: 'テスト環境を更新する', assignee: '森下 航', meetingId: 'm-02', done: false },
  { id: 't-05', title: '不具合一覧を整理する', assignee: '森下 航', meetingId: 'm-02', done: true },
  { id: 't-06', title: 'ヒアリング結果をまとめる', assignee: '早川 千尋', meetingId: 'm-03', done: false },
  { id: 't-07', title: '顧客への御礼メールを送る', assignee: '早川 千尋', meetingId: 'm-03', done: true },
  { id: 't-08', title: '求人票の文面を見直す', assignee: '野村 拓真', meetingId: 'm-04', done: false },
  { id: 't-09', title: '面接日程を調整する', assignee: '野村 拓真', meetingId: 'm-04', done: false },
  { id: 't-10', title: '予算申請書を提出する', assignee: '高瀬 美里', meetingId: 'm-05', done: false },
  { id: 't-11', title: '広告費の実績を集計する', assignee: '野村 拓真', meetingId: 'm-05', done: true },
  { id: 't-12', title: '次回の議題を集める', assignee: '早川 千尋', meetingId: 'm-05', done: false },
];

export const assignees = ['高瀬 美里', '森下 航', '早川 千尋', '野村 拓真', '佐伯 遥'];
