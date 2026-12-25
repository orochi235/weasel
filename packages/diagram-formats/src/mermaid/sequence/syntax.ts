/** The pieces of Mermaid's `sequenceDiagram` syntax both the reader and the writer know: arrows, participant types, and text. */
import type { Outline, SeqMessage } from '@weasel-js/diagram';
import { drawableColor } from '../../colorCheck';
import { markupLines } from '../../graphRead';

/** A message's arrow, as its line, head, and whether it has a head at both ends. */
export type Arrow = Pick<SeqMessage, 'line' | 'head'> & { both?: true; async?: true };

/** Every arrow, longest first, so a match never stops at a shorter arrow's prefix. */
export const ARROWS: readonly (readonly [string, Arrow])[] = [
  ['<<-->>', { line: 'dashed', head: 'arrow', both: true }],
  ['<<->>', { line: 'solid', head: 'arrow', both: true }],
  ['-->>', { line: 'dashed', head: 'arrow' }],
  ['->>', { line: 'solid', head: 'arrow' }],
  ['--x', { line: 'dashed', head: 'cross' }],
  ['-x', { line: 'solid', head: 'cross' }],
  ['--)', { line: 'dashed', head: 'open', async: true }],
  ['-)', { line: 'solid', head: 'open', async: true }],
  ['-->', { line: 'dashed', head: 'none' }],
  ['->', { line: 'solid', head: 'none' }],
];

/** The arrow that writes `m`, and whether it lost its second head. */
export function arrowOf(m: Pick<SeqMessage, 'line' | 'head' | 'both'>): { arrow: string; dropsBoth: boolean } {
  const both = m.both === true && m.head === 'arrow';
  const found = ARROWS.find(([, a]) => a.line === m.line && a.head === m.head && (a.both === true) === both)!;
  return { arrow: found[0], dropsBoth: m.both === true && !both };
}

/** A participant type's outline. `participant` is a plain box. */
export const TYPE_OUTLINES: Readonly<Record<string, Outline | undefined>> = {
  participant: undefined, actor: 'actor', boundary: 'boundary', control: 'control', entity: 'entity', database: 'cylinder',
  collections: 'collections', queue: 'queue',
};

/** The participant type that draws `outline`, or `null` for one Mermaid has no type for. */
export function typeOf(outline: Outline | undefined): string | null {
  if (outline === undefined || outline === 'rect') return 'participant';
  return Object.entries(TYPE_OUTLINES).find(([, o]) => o === outline)?.[0] ?? null;
}

/** Mermaid's text as plain text: `<br>` a line break, entities read. */
export const plainText = (text: string): string => markupLines(text.trim(), true).join('\n');

const ENTITIES: Readonly<Record<'#' | ';' | '<' | '>' | '&' | '\u00a0', string>> = {
  '#': '#35;', ';': '#59;', '<': '#lt;', '>': '#gt;', '&': '#38;', '\u00a0': '#160;',
};

/** Text as Mermaid writes it in a sequence: line breaks, `\r` among them, as `<br>`, and what it reads as syntax, and a no-break
 *  space, which it trims, as entities. An `&` is one only before a `#`, a `;`, a
 *  no-break space, or an `&` that is one, whose `#35;`, `#59;`, `#160;`, or `#38;` would otherwise make an HTML
 *  reference of it. */
export function mermaidSeqText(text: string): string {
  if (!/[#;<>&\r\n\u00a0]/.test(text)) return text;
  return text.split(/\r\n?|\n/).map((l) => l.replace(/[#;<>\u00a0]|&(?=&*[#;\u00a0])/g, (c) => ENTITIES[c as keyof typeof ENTITIES])).join('<br>');
}

/** The color a box's or a rect's text opens with, or `undefined`: a function or hex color, or a bare word only where it
 *  names one. */
export function leadingColor(text: string): string | undefined {
  const color = /^(rgba?\([^)]*\)|hsla?\([^)]*\)|#[0-9a-f]{3,8}\b|[a-z]+(?=\s|$))/i.exec(text)?.[0];
  return color !== undefined && (!/^[a-z]+$/i.test(color) || drawableColor(color)) ? color : undefined;
}

/** Two spellings Mermaid draws alike, as nothing, given a box's and a rect's two meanings. `rect transparent` is a fill set
 *  to transparent, as written, and a rect with no fill is written `rect rgba(0, 0, 0, 0)`, which reads back as none. A
 *  box keeps `transparent` as no color, Mermaid's own idiom for a label opening with a color word (`box transparent
 *  Aqua`), so a box filled transparent is written `rgba(0, 0, 0, 0)` instead, which reads back as that fill. */
export const TRANSPARENT = 'transparent';
export const CLEAR = 'rgba(0, 0, 0, 0)';

/** Which of {@link TRANSPARENT} and {@link CLEAR} `color` spells, in any case and spacing, or `undefined`. */
export function clearSpelling(color: string): typeof TRANSPARENT | typeof CLEAR | undefined {
  const c = color.replace(/\s+/g, '').toLowerCase();
  return c === TRANSPARENT ? TRANSPARENT : c === CLEAR.replace(/\s+/g, '') ? CLEAR : undefined;
}
