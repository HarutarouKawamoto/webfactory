export interface Speaker {
  id: string;
  name: string;
  affiliation: string;
  role: string;
  talk: string;
  initial: string;
}

export interface Slot {
  time: string;
  content: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface Takeaway {
  theme: string;
  detail: string;
  speaker: string;
}

export type VariantId = 'a' | 'b';

export interface VariantCopy {
  id: VariantId;
  title: string;
  description: string;
  eyebrow: string;
  headline: string;
  lead: string;
  closing: string;
}

export const EVENT = {
  name: 'Toriwa Dev Conf 2027',
  date: '2027年3月13日（土）',
  hours: '10:00〜17:15',
  venue: 'みなと区民ホール',
  venueNote: '大ホール（定員400名）',
  price: '一般8,000円・学生無料',
  organizer: 'Toriwa Dev Conf 実行委員会（架空）',
  registerPath: '/register/',
} as const;

export const SPEAKERS: Speaker[] = [
  {
    id: 'morishita',
    name: '森下 遥',
    affiliation: '株式会社ソラマメ技研',
    role: 'フロントエンドリード',
    talk: '型で守る、型に縛られない：TypeScript大規模移行の3年間',
    initial: '森',
  },
  {
    id: 'saeki',
    name: '佐伯 透',
    affiliation: 'ノギク製作所',
    role: 'プラットフォームエンジニア',
    talk: '1日100回デプロイする組織の、止める勇気',
    initial: '佐',
  },
  {
    id: 'miyauchi',
    name: '宮内 千尋',
    affiliation: 'カザミ合同会社',
    role: 'アクセシビリティエンジニア',
    talk: 'アクセシビリティを「後で」にしない設計レビュー',
    initial: '宮',
  },
  {
    id: 'torigoe',
    name: '鳥越 樹',
    affiliation: 'フクロウ電算',
    role: 'パフォーマンスエンジニア',
    talk: 'Webパフォーマンス、計測から始める改善の順番',
    initial: '鳥',
  },
  {
    id: 'arima',
    name: '有馬 紗季',
    affiliation: 'ユウナギ書房 デジタル部',
    role: 'QAリード',
    talk: 'テストが速いチームは何を捨てたのか',
    initial: '有',
  },
  {
    id: 'onodera',
    name: '小野寺 蓮',
    affiliation: '株式会社ミナモラボ',
    role: 'エンジニアリングマネージャー',
    talk: 'マネージャーが読める設計ドキュメントの書き方',
    initial: '小',
  },
];

const talk = (name: string) => {
  const s = SPEAKERS.find((sp) => sp.name === name);
  if (!s) throw new Error(`unknown speaker: ${name}`);
  return `${s.name}「${s.talk}」`;
};

export const TIMETABLE: Slot[] = [
  { time: '10:00〜10:15', content: 'オープニング' },
  { time: '10:15〜11:00', content: talk('森下 遥') },
  { time: '11:15〜12:00', content: talk('佐伯 透') },
  { time: '12:00〜13:00', content: '昼休憩' },
  { time: '13:00〜13:45', content: talk('宮内 千尋') },
  { time: '14:00〜14:45', content: talk('鳥越 樹') },
  { time: '15:00〜15:45', content: talk('有馬 紗季') },
  { time: '16:00〜16:45', content: talk('小野寺 蓮') },
  { time: '17:00〜17:15', content: 'クロージング' },
];

export const FAQ: FaqItem[] = [
  {
    q: '学生の参加に条件はありますか？',
    a: '当日の受付で学生証をご提示ください。学生証がない場合は一般料金となります。',
  },
  {
    q: '領収書は発行できますか？',
    a: 'はい。開催後に、お申し込み時のメールアドレス宛てに領収書をお送りします。',
  },
  {
    q: '講演の録画は公開されますか？',
    a: 'はい。開催から2週間後を目安に、全講演の録画を公開します。',
  },
  {
    q: '当日の昼食は出ますか？',
    a: '昼食の提供はありません。昼休憩の60分間に会場周辺の飲食店をご利用ください。',
  },
  {
    q: '会社の経費で申し込めますか？',
    a: 'はい。請求書払いに対応しています。申込時に会社名と請求先をご入力ください。',
  },
];

export const TAKEAWAYS: Takeaway[] = [
  {
    theme: '型の移行を止めずに進める段取り',
    detail: '既存コードを動かしたまま、型の厳しさを段階的に上げていく進め方。',
    speaker: '森下 遥',
  },
  {
    theme: 'デプロイを「止める」判断の基準',
    detail: '頻繁に出すチームほど持っている、リリースを止める条件の決め方。',
    speaker: '佐伯 透',
  },
  {
    theme: 'アクセシビリティを組み込んだ設計レビュー',
    detail: '仕上げ工程ではなく、設計段階で確認するためのチェック観点。',
    speaker: '宮内 千尋',
  },
  {
    theme: '計測から始めるパフォーマンス改善',
    detail: 'どこから手を付けるかを数字で決める、改善の優先順位の付け方。',
    speaker: '鳥越 樹',
  },
  {
    theme: '速いテストのための捨て方',
    detail: '網羅よりも速さを選んだチームが、何を残し何を手放したか。',
    speaker: '有馬 紗季',
  },
  {
    theme: 'マネージャーに伝わる設計ドキュメント',
    detail: '技術判断の理由を、非エンジニアにも読める形で残す書き方。',
    speaker: '小野寺 蓮',
  },
];

export const VARIANTS: Record<VariantId, VariantCopy> = {
  a: {
    id: 'a',
    title: 'Toriwa Dev Conf 2027 — 第一線の6人に会う一日',
    description:
      '2027年3月13日（土）、みなと区民ホールで開催する技術カンファレンス「Toriwa Dev Conf 2027」。第一線でプロダクトを支える6人のエンジニアが、設計判断の裏側を語ります（架空のイベントです）。',
    eyebrow: 'Toriwa Dev Conf 2027',
    headline: 'あの設計の裏側を、本人から聴く一日',
    lead: '第一線でプロダクトを支える6人のエンジニアが、設計判断の裏側を自分の言葉で語ります。',
    closing: '6人の話を、同じ会場で。席には限りがあります。',
  },
  b: {
    id: 'b',
    title: 'Toriwa Dev Conf 2027 — 明日から使える学びを持ち帰る',
    description:
      '2027年3月13日（土）、みなと区民ホールで開催する技術カンファレンス「Toriwa Dev Conf 2027」。型の移行、デプロイ、アクセシビリティ、計測など、チームで試せる6つのテーマを持ち帰れます（架空のイベントです）。',
    eyebrow: 'Toriwa Dev Conf 2027',
    headline: '月曜から使える設計の引き出しを、持ち帰る一日',
    lead: '型の移行、デプロイ、アクセシビリティ、計測。チームで試せる6つのテーマを、1日で持ち帰れます。',
    closing: '持ち帰った引き出しを、月曜のチームで開けてみてください。',
  },
};
