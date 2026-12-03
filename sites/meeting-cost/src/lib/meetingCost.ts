/** total = 人数×時給×分÷60、perMinute = 人数×時給÷60。どちらも1円未満を四捨五入（Math.round、0.5は切り上げ）した整数円。参加人数が1以上の整数でない場合、時給が負の場合、分が負の場合は、表示用の理由文をメッセージにした Error を投げる。 */
export function calculateMeetingCost(attendees: number, hourlyRate: number, minutes: number): { total: number; perMinute: number } {
  void [attendees, hourlyRate, minutes];
  throw new Error('not implemented: calculateMeetingCost');
}

/** 整数円を3桁区切り（ja-JP）にして末尾に「円」を付ける。 */
export function formatYen(amount: number): string {
  void [amount];
  throw new Error('not implemented: formatYen');
}
