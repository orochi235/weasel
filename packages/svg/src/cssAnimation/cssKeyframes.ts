/** A `@keyframes` body read as stops: which value each keyframe gives each property, and the easing out of it. */
import { cssNumber } from '../stylesheets/cssNumber';
import { parseDeclarations, stripComments } from '../stylesheets/cssScan';
import { closeOf, isDelim, tokenAt } from '../stylesheets/cssTokens';
import { cssEasing, longhandOf } from './cssTiming';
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
    // `-0%` is 0 as written.
    return ((cssNumber(s, '%') ?? NaN) + 0) / 100;
  });
  return offsets.every((o) => o >= 0 && o <= 1) ? offsets : [];
}

/** Each longhand a keyframe's `block` sets, by the last declaration of it or of a shorthand it is part of that CSS takes:
 *  one it rejects and one marked `!important` are passed over, with a warning. */
function declaredIn(block: string, warn: (message: string) => void): Map<string, string> {
  const out = new Map<string, string>();
  for (const d of parseDeclarations(block)) {
    const longhands = d.important ? null : longhandsOf(d.prop, d.value);
    if (longhands === null) warn(`${d.prop}: ${d.value} ${d.important ? 'is marked !important in a keyframe' : `is not a valid ${d.prop}`}; it is ignored, as CSS ignores it`);
    for (const [prop, value] of longhands ?? []) if (!IGNORED.test(prop)) out.set(prop, value);
  }
  return out;
}

/** The animation longhands CSS ignores in a keyframe, whose easing and composition alone it reads. */
const IGNORED = /^animation-(?!timing-function$|composition$)/;

/** A `@keyframes` body as stops per longhand. */
export function stopsOf(body: string, warn: (message: string) => void): Map<string, Stop[]> {
  const out = new Map<string, Stop[]>();
  for (const { selector, block } of blocksOf(body)) {
    const declared = declaredIn(block, warn);
    // A list of them eases a keyframe by its first.
    const ease = longhandOf(declared.get('animation-timing-function') ?? null, 0);
    const easing = ease === undefined ? null : cssEasing(ease);
    for (const offset of offsetsOf(selector)) {
      for (const [prop, raw] of declared) {
        if (prop === 'animation-timing-function') continue;
        const list = out.get(prop) ?? out.set(prop, []).get(prop)!;
        const same = list.findIndex((s) => s.offset === offset);
        if (same >= 0) list.splice(same, 1);
        list.push({ offset, raw, easing });
      }
    }
  }
  for (const list of out.values()) list.sort((a, b) => a.offset - b.offset);
  return out;
}
