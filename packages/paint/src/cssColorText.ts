const TOKENS = /\/\*[\s\S]*?(?:\*\/|$)|\\(?:([\da-f]{1,6})(?:\r\n|[\t\n\f\r ])?|([^\n\f\r]))/gi;
const IDENTIFIER_CHARACTER = /^[-_a-z\d\u0080-\u{10ffff}]$/iu;

export function normalizeCssColorText(text: string): string {
  if (!text.includes('/*') && !text.includes('\\')) return text;
  return text.replace(TOKENS, (token: string, hex?: string, escaped?: string) => {
    if (token.startsWith('/*')) return token.endsWith('*/') && token.length >= 4 ? ' ' : token;
    const point = hex === undefined ? 0 : Number.parseInt(hex, 16);
    const character = escaped ?? (point <= 0x10ffff ? String.fromCodePoint(point) : '');
    return IDENTIFIER_CHARACTER.test(character) ? character : token;
  });
}
