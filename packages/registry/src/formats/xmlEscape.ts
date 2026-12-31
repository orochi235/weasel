/**
 * Escaping for XML written by hand: SVG, a paint kind's `toSvg`, a diagram format.
 *
 * XML 1.0 cannot hold most C0 controls, U+FFFE, U+FFFF, or half a surrogate
 * pair, even as character references, and a parser rejects the whole
 * document over one. A vertical tab or form feed is a line break where text
 * comes from (a word processor's clipboard), so those become `\n`; the rest
 * are written as U+FFFD, the replacement character, so the text keeps its length
 * and shows where something was.
 */

const LINE_BREAK_CONTROLS = /[\u000B\u000C]/g;
const NOT_XML_CHAR = /[\u0000-\u0008\u000E-\u001F￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

function xmlChars(s: string): string {
  return s.replace(LINE_BREAK_CONTROLS, '\n').replace(NOT_XML_CHAR, '\uFFFD');
}

/** Whether `s` holds a character the escapes write as U+FFFD. */
export function holdsNonXmlChar(s: string): boolean {
  NOT_XML_CHAR.lastIndex = 0;
  return NOT_XML_CHAR.test(s);
}

/** A parser turns a literal tab or line break in an attribute value into a
 *  space, so those are written as character references. */
export function escapeAttr(s: string): string {
  return xmlChars(s)
    .replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')
    .replace(/\t/g, '&#9;').replace(/\n/g, '&#10;').replace(/\r/g, '&#13;');
}

/** A parser reads a literal carriage return in content as a newline, so it is
 *  written as a character reference. */
export function escapeText(s: string): string {
  return xmlChars(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\r/g, '&#13;');
}
