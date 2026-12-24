/**
 * `text` as a CSS string token, which reads back as `text`. Not `JSON.stringify`: CSS reads a backslash before a
 * letter that is not a hex digit as the letter alone, so JSON's `\n` and `\u0001` come back as `n` and `u0001`.
 * A line break must be escaped, and is written as its code point. U+0000 is written as U+FFFD, since CSS has no
 * spelling for it and reads that however it is written.
 */
export function cssString(text: string): string {
  return `"${text.replaceAll('\0', '\ufffd').replace(/[\\"\n\r\f]/g, (c) => (c === '\\' || c === '"' ? `\\${c}` : `\\${c.charCodeAt(0).toString(16)} `))}"`;
}

/** `text` with its CSS escapes resolved: `\X` to `X`, and `\` with up to six hex digits (and one trailing CSS whitespace unit)
 *  to that code point. An escaped newline is removed. */
export function cssUnescape(text: string): string {
  return text.replace(/\\(?:([0-9a-fA-F]{1,6})(?:\r\n|[ \t\n\r\f])?|\r\n|[\n\r\f]|([^]))/g, (_, hex: string | undefined, ch: string | undefined) => {
    if (hex === undefined) return ch ?? '';
    const cp = parseInt(hex, 16);
    return cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff) ? '�' : String.fromCodePoint(cp);
  });
}
