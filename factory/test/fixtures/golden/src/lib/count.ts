/** 文字数（サロゲートペアも1文字）、空白を除いた文字数、行数を返す */
export function countText(text: string): { chars: number; noSpaces: number; lines: number } {
  const chars = [...text].length;
  const noSpaces = [...text.replace(/\s/g, '')].length;
  const lines = text === '' ? 0 : text.split('\n').length;
  return { chars, noSpaces, lines };
}
