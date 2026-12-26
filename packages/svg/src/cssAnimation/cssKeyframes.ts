/** A `@keyframes` body read as stops: which value each keyframe gives each property, and the easing out of it. */
import { parseDeclarations, stripComments } from '../stylesheets/cssScan';
import { closeOf, isDelim, tokenAt } from '../stylesheets/cssTokens';
import { cssEasing } from './cssTiming';
import type { Stop } from './cssKeys';
import { longhandsOf } from '../cascade/shorthands';

/** The keyframe blocks of `body`, each with its selector. */
function blocksOf(body: string): { selector: string; block: string }[] {
  const out: { selector: string; block: string }[] = [];
  let start = 0;
  for (let t = tokenAt(body, 0); t;) {
    let next = t.end;
    if (isDelim(t, '{')) {
      const close = closeOf(body, t.start);
      next = close ?? body.length;
      out.push({ selector: stripComments(body.slice(start, t.start)), block: body.slice(t.end, close === null ? next : close - 1) });
      start = next;
    }
    t = tokenAt(body, next);
  }
  return out;
}

/** The offsets a keyframe selector names; none where any part of it is not one, as CSS then drops the block. */
function offsetsOf(selector: string): number[] {
  const offsets = selector.split(',').map((part) => {
    const s = part.trim().toLowerCase();
    if (s === 'from') return 0;
    if (s === 'to') return 1;
    return /^\+?(?:\d*\.)?\d+(?:e[+-]?\d+)?%$/.test(s) ? Number(s.slice(0, -1)) / 100 : NaN;
  });
  return offsets.every((o) => o >= 0 && o <= 1) ? offsets : [];
}

/** A `@keyframes` body as stops per property. Within a block the last declaration CSS takes stands: one it rejects
 *  and one marked `!important` are passed over, with a warning. */
export function stopsOf(body: string, warn: (message: string) => void): Map<string, Stop[]> {
  const out = new Map<string, Stop[]>();
  for (const { selector, block } of blocksOf(body)) {
    const declarations = parseDeclarations(block).filter((d) => {
      const refusal = d.important ? 'is marked !important in a keyframe' : longhandsOf(d.prop, d.value) === null ? `is not a valid ${d.prop}` : null;
      if (refusal) warn(`${d.prop}: ${d.value} ${refusal}; it is ignored, as CSS ignores it`);
      return !refusal;
    });
    const ease = declarations.filter((d) => d.prop === 'animation-timing-function').at(-1);
    const easing = ease ? cssEasing(ease.value) : null;
    for (const offset of offsetsOf(selector)) {
      for (const d of declarations) {
        if (d.prop === 'animation-timing-function') continue;
        const list = out.get(d.prop) ?? out.set(d.prop, []).get(d.prop)!;
        const same = list.findIndex((s) => s.offset === offset);
        if (same >= 0) list.splice(same, 1);
        list.push({ offset, raw: d.value, easing });
      }
    }
  }
  for (const list of out.values()) list.sort((a, b) => a.offset - b.offset);
  return out;
}
