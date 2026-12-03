export const ATTENDEES_ERROR = '参加人数は1人以上の整数で入力してください';
export const HOURLY_RATE_ERROR = '平均時給は0円以上で入力してください';
export const MINUTES_ERROR = '会議時間は0分以上で入力してください';
export const TOO_LARGE_ERROR = '数値が大きすぎて計算できません';

/** total = 人数×時給×分÷60、perMinute = 人数×時給÷60。どちらも1円未満を四捨五入（Math.round、0.5は切り上げ）した整数円。参加人数が1以上の整数でない場合、時給が負の場合、分が負の場合は、表示用の理由文をメッセージにした Error を投げる。 */
export function calculateMeetingCost(
  attendees: number,
  hourlyRate: number,
  minutes: number,
): { total: number; perMinute: number } {
  if (!Number.isInteger(attendees) || attendees < 1) throw new Error(ATTENDEES_ERROR);
  if (!Number.isFinite(hourlyRate) || hourlyRate < 0) throw new Error(HOURLY_RATE_ERROR);
  if (!Number.isFinite(minutes) || minutes < 0) throw new Error(MINUTES_ERROR);

  const perMinuteRaw = (attendees * hourlyRate) / 60;
  const totalRaw = (attendees * hourlyRate * minutes) / 60;
  if (!Number.isFinite(totalRaw) || !Number.isFinite(perMinuteRaw) || totalRaw > Number.MAX_SAFE_INTEGER) {
    throw new Error(TOO_LARGE_ERROR);
  }
  return { total: Math.round(totalRaw), perMinute: Math.round(perMinuteRaw) };
}

const yenFormatter = new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 0 });

/** 整数円を3桁区切り（ja-JP）にして末尾に「円」を付ける。 */
export function formatYen(amount: number): string {
  return `${yenFormatter.format(amount)}円`;
}
