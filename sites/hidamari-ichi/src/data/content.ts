// すべて架空のイベント・町・店です。

export type VariantId = 'a' | 'b';

export const EVENT = {
  name: 'ひだまり朝市 2027 春',
  date: '2027年4月18日（日）',
  time: '8:00〜12:00',
  place: 'ひだまり公園 芝生広場',
  fee: '入場無料',
  organizer: 'ひだまり朝市実行委員会（架空）',
  notice: 'このイベント・町・店はすべて架空です',
} as const;

export type ShopIcon = 'bread' | 'berry' | 'coffee' | 'dango' | 'cheese' | 'honey' | 'onigiri' | 'citrus';

export interface Shop {
  name: string;
  specialty: string;
  kind: string;
  icon: ShopIcon;
}

export const SHOPS: Shop[] = [
  { name: 'こむぎ舎', specialty: '朝焼きクロワッサン', kind: 'パン', icon: 'bread' },
  { name: '森のめぐみ農園', specialty: '朝どれいちご', kind: '農園', icon: 'berry' },
  { name: 'ひなた焙煎所', specialty: '浅煎りのハンドドリップ珈琲', kind: '珈琲', icon: 'coffee' },
  { name: 'つくし茶屋', specialty: 'よもぎ団子', kind: '和菓子', icon: 'dango' },
  { name: '青葉チーズ工房', specialty: 'できたてモッツァレラ', kind: 'チーズ', icon: 'cheese' },
  { name: 'すずね養蜂園', specialty: 'れんげはちみつの量り売り', kind: 'はちみつ', icon: 'honey' },
  { name: '三日月おむすび', specialty: '塩むすびと豚汁のセット', kind: 'ごはん', icon: 'onigiri' },
  { name: 'ことり果樹園', specialty: '甘夏のしぼりたてジュース', kind: '果物', icon: 'citrus' },
];

export type ProgramKind = 'edge' | 'play' | 'workshop' | 'stage';

export interface ProgramItem {
  time: string;
  title: string;
  kind: ProgramKind;
}

export const PROGRAM: ProgramItem[] = [
  { time: '8:00', title: '開場・朝市スタート', kind: 'edge' },
  { time: '8:30', title: 'みんなでラジオ体操', kind: 'play' },
  { time: '9:00', title: '親子でつくる草木染めハンカチ', kind: 'workshop' },
  { time: '10:00', title: '野菜の重さ当てクイズ', kind: 'play' },
  { time: '10:30', title: 'ひだまり楽団の青空ミニコンサート', kind: 'stage' },
  { time: '11:30', title: 'じゃんけん大会', kind: 'play' },
  { time: '12:00', title: '閉場', kind: 'edge' },
];

export const ACCESS = [
  { key: 'address', text: '住所：ひだまり町3丁目2-1（架空）' },
  { key: 'train', text: '電車：ひだまり町駅 東口から徒歩8分' },
  { key: 'bus', text: 'バス：ひだまり循環バス「公園前」下車すぐ' },
  { key: 'parking', text: '駐車場：あり（公園北側・40台・無料）' },
] as const;

export interface FaqItem {
  q: string;
  a: string;
}

export const FAQ: FaqItem[] = [
  {
    q: '雨の日も開催しますか？',
    a: '小雨なら開催します。荒天で中止する場合は、前日18時までにこのページでお知らせします。',
  },
  {
    q: '小さな子ども連れでも楽しめますか？',
    a: 'はい。芝生広場にはベビーカーで入れて、授乳とおむつ替えのテントもあります。',
  },
  { q: 'ワークショップは予約が必要ですか？', a: 'いいえ。当日、受付テントで先着順に受け付けます。' },
  { q: '犬を連れて行けますか？', a: 'はい。リードをつければ芝生広場に一緒に入れます。' },
  {
    q: '登録しないと入場できませんか？',
    a: 'いいえ。登録しなくても入場できます。登録は来場の目安にするためのものです。',
  },
];

export interface VariantCopy {
  id: VariantId;
  title: string;
  description: string;
  h1: [string, string];
  lead: string;
  ctaNote: string;
  shopsHeading: string;
  shopsLead: string;
  programHeading: string;
  programLead: string;
  /** プログラムで強調する種類 */
  programPick: ProgramKind[];
  finalHeading: string;
  finalLead: string;
}

export const VARIANTS: Record<VariantId, VariantCopy> = {
  a: {
    id: 'a',
    title: 'ひだまり朝市 2027 春 — つくり手の店がならぶ朝市',
    description:
      '2027年4月18日（日）8:00〜12:00、ひだまり公園 芝生広場で開く朝市。パン屋・農園・焙煎所など8つの店が自慢の名物を持って集まります。入場無料。',
    h1: ['パンに野菜に珈琲に。', 'つくり手の店が芝生にならぶ朝。'],
    lead: '町のパン屋や農園、焙煎所が、自慢の名物を持って集まります。',
    ctaNote: '登録は来場の目安にするためのもの。気軽にどうぞ。',
    shopsHeading: 'つくり手の店が、芝生にならびます',
    shopsLead: '焼きたて、とれたて、いれたて。どの店も、その朝いちばんの自慢を持ってきます。',
    programHeading: '朝市のあいまに、ちいさな催し',
    programLead: '買いものの合間に、のぞいてみてください。',
    programPick: ['edge'],
    finalHeading: 'おなかをすかせて、来てください',
    finalLead: 'クロワッサンも、いちごも、はちみつも。売り切れる前の朝早めがおすすめです。',
  },
  b: {
    id: 'b',
    title: 'ひだまり朝市 2027 春 — 家族で楽しむ朝市',
    description:
      '2027年4月18日（日）8:00〜12:00、ひだまり公園 芝生広場で開く朝市。親子の草木染めワークショップや青空コンサートを家族でのんびり楽しめます。入場無料。',
    h1: ['草木染めに、青空コンサート。', '家族で過ごす日曜の朝。'],
    lead: '親子のワークショップや芝生のコンサートを、子どもと一緒にのんびり楽しめます。',
    ctaNote: 'ベビーカーのまま芝生へ。授乳・おむつ替えのテントもあります。',
    shopsHeading: 'おなかがすいたら、芝生の店へ',
    shopsLead: '遊んだあとの朝ごはんも、おみやげも。8つの店がそろいます。',
    programHeading: '親子で過ごす、朝のプログラム',
    programLead: 'ワークショップは予約いりません。当日、受付テントへどうぞ。',
    programPick: ['workshop', 'stage', 'play'],
    finalHeading: 'レジャーシートを持って、芝生へ',
    finalLead: '草木染めのハンカチは、その日のおみやげに。家族みんなでのんびりどうぞ。',
  },
};
