// ポケットハコ LP のコピーとデータ。A案・B案は並び順と訴求だけが違い、
// 機能・料金・声・FAQ の文言は共通（spec の受け入れ例どおり）。

export type FeatureId = 'receipt' | 'report' | 'share';

export interface Feature {
  id: FeatureId;
  name: string;
  body: string;
}

export const features: Record<FeatureId, Feature> = {
  receipt: {
    id: 'receipt',
    name: 'レシート撮影で自動記録',
    body: 'レシートを撮ると、日付・お店・金額を読み取って記録します。',
  },
  report: {
    id: 'report',
    name: '月末ふりかえりレポート',
    body: '予算より多く使った項目を、月末に色分けでお知らせします。',
  },
  share: {
    id: 'share',
    name: 'ふたりで共有',
    body: 'パートナーと同じ家計簿を、それぞれのスマホから見られます。',
  },
};

export type VoiceId = 'morikawa' | 'onishi' | 'hayase';

export interface Voice {
  id: VoiceId;
  name: string;
  profile: string;
  quote: string;
  /** どの機能の話か（小さな絵柄に使う） */
  topic: FeatureId;
}

export const voices: Record<VoiceId, Voice> = {
  morikawa: {
    id: 'morikawa',
    name: '森川 ゆりさん',
    profile: '34歳・会社員',
    quote: '手入力が面倒で3回やめた家計簿が、撮るだけになって半年続いています。',
    topic: 'receipt',
  },
  onishi: {
    id: 'onishi',
    name: '大西 健太さん',
    profile: '38歳・エンジニア',
    quote: '月末のレポートで外食が多い月がわかり、夫婦で話すきっかけになりました。',
    topic: 'report',
  },
  hayase: {
    id: 'hayase',
    name: '早瀬 あかりさん',
    profile: '29歳・看護師',
    quote: '共働きで別々に払っていた支出が、ひとつの画面にまとまりました。',
    topic: 'share',
  },
};

export interface PlanRow {
  label: string;
  free: string;
  premium: string;
}

export const planRows: PlanRow[] = [
  { label: '月額', free: '0円', premium: '480円' },
  { label: 'レシート撮影での記録', free: '月30枚まで', premium: '無制限' },
  { label: '月末ふりかえりレポート', free: '合計金額のみ', premium: '項目別の色分けつき' },
  { label: 'パートナーとの共有', free: 'なし', premium: '2人まで' },
];

export interface FaqItem {
  q: string;
  a: string;
}

export const faqs: FaqItem[] = [
  {
    q: '本当に無料で使えますか？',
    a: 'はい。無料プランはずっと0円で、レシート撮影は月30枚までご利用いただけます。',
  },
  {
    q: '無料体験のあと、自動で課金されますか？',
    a: 'いいえ。30日間の無料体験が終わると、自動で無料プランに戻ります。',
  },
  {
    q: '銀行口座の登録は必要ですか？',
    a: 'いいえ。口座を登録しなくても、レシート撮影と手入力で記録できます。',
  },
  {
    q: 'パートナーと一緒に使えますか？',
    a: 'はい。プレミアムでは、2人まで同じ家計簿を共有できます。',
  },
  {
    q: '機種を変えてもデータは引き継げますか？',
    a: 'はい。アカウントでログインすれば、新しいスマホでもそのまま続きから使えます。',
  },
];

/** 月末ふりかえりレポートの見本（ヒーローB・機能紹介で使う架空の数字） */
export interface ReportItem {
  label: string;
  budget: number;
  spent: number;
}

export const sampleReport: ReportItem[] = [
  { label: '食費', budget: 40000, spent: 36800 },
  { label: '外食', budget: 12000, spent: 15200 },
  { label: '日用品', budget: 8000, spent: 6900 },
  { label: '交通', budget: 10000, spent: 8400 },
];

export const yen = new Intl.NumberFormat('ja-JP');

export interface Variant {
  id: 'a' | 'b';
  title: string;
  description: string;
  eyebrow: string;
  headline: string;
  lead: string;
  /** CTA 下の小さな安心ポイント */
  reassurance: string[];
  heroVisual: 'receipt' | 'report';
  featureOrder: FeatureId[];
  voiceOrder: VoiceId[];
  featuresHeading: string;
  closingHeading: string;
  closingBody: string;
}

const reassurance = ['クレジットカード登録なし', '体験後は自動で無料プランへ'];

export const variants: Record<'a' | 'b', Variant> = {
  a: {
    id: 'a',
    title: 'ポケットハコ — レシートを撮るだけの家計簿アプリ',
    description:
      '家計簿アプリ「ポケットハコ」は、レシートを撮るだけで日付・お店・金額を自動で記録。入力の手間がないから、今度は続けられます。30日間の無料体験受付中（架空のアプリです）。',
    eyebrow: '入力しない家計簿',
    headline: 'レシートを撮るだけで、家計簿はおしまい。',
    lead: '買い物のあとにスマホで1枚撮れば、日付・お店・金額が自動で記録されます。入力の手間がないから、今度は続けられます。',
    reassurance,
    heroVisual: 'receipt',
    featureOrder: ['receipt', 'report', 'share'],
    voiceOrder: ['morikawa', 'onishi', 'hayase'],
    featuresHeading: '続けるための、3つのしかけ',
    closingHeading: '次のレシートから、はじめてみませんか。',
    closingBody: '撮るだけなら、忙しい日でも続きます。まずは30日間、プレミアムの全機能をお試しください。',
  },
  b: {
    id: 'b',
    title: 'ポケットハコ — 使いすぎがひと目でわかる家計簿アプリ',
    description:
      '家計簿アプリ「ポケットハコ」の月末ふりかえりレポートは、予算より多く使った項目を色でお知らせ。責めずに、来月のちょうどいい使い方を一緒に見つけます。30日間の無料体験受付中（架空のアプリです）。',
    eyebrow: '月末がこわくない家計簿',
    headline: '月末に、使いすぎがひと目でわかる。',
    lead: '月末ふりかえりレポートが、予算より多く使った項目を色でお知らせ。責めずに、来月のちょうどいい使い方を一緒に見つけます。',
    reassurance,
    heroVisual: 'report',
    featureOrder: ['report', 'receipt', 'share'],
    voiceOrder: ['onishi', 'morikawa', 'hayase'],
    featuresHeading: '安心して月末を迎える、3つのしかけ',
    closingHeading: '今月のふりかえりから、はじめてみませんか。',
    closingBody: '使いすぎた月も、責めずに次へ。まずは30日間、プレミアムの全機能をお試しください。',
  },
};
