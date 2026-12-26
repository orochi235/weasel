/**
 * The characters text breaks lines at, and how a written line says which of them opened it, so text read back
 * holds the same break characters the canvas broke at.
 */

/** UAX #14's hard breaks, a CR LF pair counted once, as text layout breaks lines. */
export const HARD_BREAKS = /\r\n|[\n\v\f\r\u0085\u2028\u2029]/g;

/** The `<tspan>` attribute marking the hyphen a line drawn as the layout broke it ends in, where it broke at a soft
 *  hyphen (U+00AD): the tspan's text is what the line draws there, and a reader takes it back as the soft hyphen. */
export const HYPHEN_ATTR = 'data-weasel-hyphen';

/** U+00AD SOFT HYPHEN, which draws a hyphen only where a line breaks at it. */
export const SOFT_HYPHEN = '\u00ad';

/** The `<tspan>` attribute naming the break characters it steps down past, where any is not `\n`. */
export const BREAKS_ATTR = 'data-weasel-breaks';

const NAMES: ReadonlyMap<string, string> = new Map([
  ['\n', 'lf'], ['\r\n', 'crlf'], ['\r', 'cr'], ['\v', 'vt'], ['\f', 'ff'], ['\u0085', 'nel'], ['\u2028', 'ls'], ['\u2029', 'ps'],
]);
const BY_NAME: ReadonlyMap<string, string> = new Map([...NAMES].map(([sep, name]) => [name, sep]));

/** Each hard break in `text`, in order. */
export function breaksIn(text: string): string[] {
  return text.match(HARD_BREAKS) ?? [];
}

/** `pieces` of one text, each cut at the text's hard breaks: its lines, and the break between each pair. A break
 *  spanning pieces, as a CR LF can, goes with the one it starts in. */
export function splitAtBreaks(pieces: readonly string[]): { lines: string[]; breaks: string[] }[] {
  const text = pieces.join('');
  const found = [...text.matchAll(HARD_BREAKS)];
  let next = 0;
  let start = 0;
  /** Where the text after the last break taken starts. */
  let from = 0;
  return pieces.map((piece) => {
    const end = start + piece.length;
    const lines: string[] = [];
    const breaks: string[] = [];
    from = Math.max(from, start);
    for (; next < found.length && found[next]!.index < end; next++) {
      const { index, 0: sep } = found[next]!;
      lines.push(text.slice(from, index));
      breaks.push(sep);
      from = index + sep.length;
    }
    lines.push(text.slice(from, end));
    start = end;
    return { lines, breaks };
  });
}

/** The attribute naming `breaks`, or none where each is `\n`, which a reader takes by default. */
export function breaksAttrs(breaks: readonly string[]): string[] {
  return breaks.every((b) => b === '\n') ? [] : [`${BREAKS_ATTR}="${breaks.map((b) => NAMES.get(b) ?? 'lf').join(' ')}"`];
}

/** The `lines` break characters `tspan` steps down past: as it names them, or `\n` each where it names no such count. */
export function breaksOf(tspan: Element, lines: number): string[] {
  const names = tspan.getAttribute(BREAKS_ATTR)?.trim().split(/\s+/) ?? [];
  const named = names.map((n) => BY_NAME.get(n));
  return named.length === lines && named.every((b) => b !== undefined) ? (named as string[]) : Array(lines).fill('\n');
}
