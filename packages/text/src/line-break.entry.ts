/**
 * `@weasel-js/text/line-break` — the greedy Unicode wrap alone.
 *
 * It takes code points and a width function and reads no font, so a package or a server that
 * measures its own way can wrap text without a browser, which the main entry needs.
 *
 * @packageDocumentation
 */

export { isFullEm, isHardLineBreak } from './layout/lineBreak/lineBreaks';
export { endsHyphenated, hangs, wrapLines } from './layout/lineBreak/wrapLines';
export type { HyphenWidth, WrappedLine } from './layout/lineBreak/wrapLines';
export type { LangAt } from './layout/lineBreak/wordBreaks';
