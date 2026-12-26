/**
 * SMIL timing as an SVG animation element writes it: clock values, `begin` / `end` lists whose
 * entries are offsets or another animation's begin or end, and the interval each animation is active.
 */
import { nameOf, SMIL_TAGS } from './smilElement';
import { tagOf } from '../read/svgTag';

const UNIT_MS = { h: 3_600_000, min: 60_000, s: 1000, ms: 1 } as const;

/** A SMIL clock value in ms: `02:30:03`, `01:02.5`, `3.2h`, `45min`, `30s`, `5ms` or `12.467` (seconds).
 *  Null for anything else. */
export function clockValue(raw: string): number | null {
  const s = raw.trim();
  const clock = /^(?:(\d+):)?(\d{1,2}):(\d{2}(?:\.\d+)?)$/.exec(s);
  if (clock) {
    const [, h, m, sec] = clock;
    return ((h ? Number(h) * 60 : 0) + Number(m)) * 60_000 + Number(sec) * 1000;
  }
  const count = /^(\d+(?:\.\d+)?|\.\d+)(h|min|s|ms)?$/.exec(s);
  return count ? Number(count[1]) * UNIT_MS[(count[2] ?? 's') as keyof typeof UNIT_MS] : null;
}

/** One entry of a `begin` or `end` list: a time on the document's clock, the begin or end of
 *  the animation `id`, or the start of its `n`th repeat, offset. */
export type TimeRef =
  | { kind: 'offset'; ms: number }
  | { kind: 'sync'; id: string; edge: 'begin' | 'end'; ms: number }
  | { kind: 'repeat'; id: string; n: number; ms: number }
  | { kind: 'other'; raw: string };

/** A `begin` or `end` attribute's entries. Events, access keys, wallclock times and `indefinite`
 *  come back as `other`. */
export function timeList(raw: string): TimeRef[] {
  return raw.split(';').map((part) => part.trim()).filter(Boolean).map(timeRef);
}

function timeRef(s: string): TimeRef {
  const signed = /^([+-])?\s*(.+)$/.exec(s);
  const plain = signed ? clockValue(signed[2]) : null;
  if (plain !== null) return { kind: 'offset', ms: signed![1] === '-' ? -plain : plain };
  const sync = /^((?:[^.\\]|\\.)+)\.(begin|end|repeat\(\s*(\d+)\s*\))\s*(?:([+-])\s*(.+))?$/.exec(s);
  if (sync) {
    const off = sync[5] === undefined ? 0 : clockValue(sync[5]);
    if (off !== null) {
      const id = sync[1].replace(/\\(.)/g, '$1');
      const ms = sync[4] === '-' ? -off : off;
      return sync[3] === undefined ? { kind: 'sync', id, edge: sync[2] as 'begin' | 'end', ms } : { kind: 'repeat', id, n: Number(sync[3]), ms };
    }
  }
  return { kind: 'other', raw: s };
}

/** Where an animation is active on the document's clock, and how long one pass of it is: `Infinity` for an
 *  indefinite one. An animation whose begin list names several times has one a time. */
export interface Interval { begin: number; end: number; pass: number }

type Warn = (message: string) => void;

/** `el`'s `min` or `max` in ms; null where it gives none the import can read. */
function limitOf(el: Element, name: 'min' | 'max'): number | null {
  const raw = el.getAttribute(name);
  return raw === null ? null : clockValue(raw);
}

/** `active` held within `el`'s `max`; a `min` that would lengthen it is warned of and left out. */
function limited(el: Element, active: number, warn: Warn): number {
  const min = limitOf(el, 'min');
  const max = limitOf(el, 'max');
  // SMIL ignores both where min is above max, and a max of 0.
  if (min !== null && max !== null && min > max) return active;
  if (min !== null && min > active) warn(`${nameOf(el)} has a min past its active duration, which the import does not carry; it plays its own`);
  return max !== null && max > 0 ? Math.min(active, max) : active;
}

/**
 * The interval of each animation element, resolved through the others' begins and ends. One resolved while a
 * chain of them that comes back to it was cut is not kept, nor are its warnings, since a later call can resolve it.
 */
export function createTimes(doc: Document, emit: Warn): (el: Element) => Interval[] | null {
  const known = new Map<Element, Interval[] | null>();
  /** Each element being resolved, outermost first, with the warnings its resolution gave so far. */
  const frames: { el: Element; said: string[] }[] = [];
  /** The outermost frame a cut chain came back to, under the frame being resolved. */
  let cutAt = Infinity;
  const warn: Warn = (message) => {
    const frame = frames.at(-1);
    if (frame) frame.said.push(message);
    else emit(message);
  };
  /** Where `ref` falls on the document's clock, for `of`'s begin or end (`which`); null, warned, where nothing tells. */
  const resolve = (ref: TimeRef, of: Element, which: 'begins' | 'ends'): number | null => {
    if (ref.kind === 'offset') return ref.ms;
    if (ref.kind === 'other') {
      warn(`${nameOf(of)} ${which} on "${ref.raw}", which waits on an event, a key, a wall clock or a script; a clip has no such clock, so it never ${which === 'begins' ? 'begins' : 'ends'} there`);
      return null;
    }
    const other = doc.getElementById(ref.id);
    if (!other || !SMIL_TAGS.includes(tagOf(other))) {
      warn(`${nameOf(of)} times itself by #${ref.id}, which is no animation`);
      return null;
    }
    const all = intervalOf(other);
    if (!all) {
      warn(`${nameOf(of)} ${which} by #${ref.id}, which has no time the import knows`);
      return null;
    }
    if (all.length > 1) warn(`${nameOf(of)} ${which} by #${ref.id}, which begins more than once; it is timed by its first begin`);
    const [at] = all;
    if (ref.kind === 'sync') {
      const edge = ref.edge === 'begin' ? at.begin : at.end;
      if (Number.isFinite(edge)) return edge + ref.ms;
      warn(`${nameOf(of)} ${which} at #${ref.id}'s end, which never comes`);
      return null;
    }
    // Repeat events count from 1: the first fires as the second pass starts.
    const repeat = at.begin + ref.n * at.pass;
    if (ref.n >= 1 && repeat < at.end) return repeat + ref.ms;
    warn(`${nameOf(of)} ${which} at #${ref.id}'s repeat ${ref.n}, which it never reaches`);
    return null;
  };

  /** `raw`'s times, resolved, in order; `fallback` alone where there is no `raw`. */
  const timesOf = (raw: string | null, of: Element, which: 'begins' | 'ends', fallback: number | null): number[] => {
    if (raw === null) return fallback === null ? [] : [fallback];
    const resolved = timeList(raw).map((r) => resolve(r, of, which)).filter((t): t is number => t !== null);
    return [...new Set(resolved)].sort((a, b) => a - b);
  };

  /** The earliest of `ends` at or after `floor`, or null where there is none; where some resolve but every one falls
   *  before `floor`, `floor` itself. */
  const endFrom = (ends: readonly number[] | null, floor: number): number | null => {
    if (ends === null) return null;
    const after = ends.find((t) => t >= floor);
    return after ?? (ends.length > 0 ? floor : null);
  };

  function intervalOf(el: Element): Interval[] | null {
    if (known.has(el)) return known.get(el)!;
    const open = frames.findIndex((f) => f.el === el);
    if (open >= 0) {
      frames[open].said.push(`${nameOf(el)} is timed by a chain that comes back to it`);
      cutAt = Math.min(cutAt, open);
      return null;
    }
    const depth = frames.push({ el, said: [] }) - 1;
    const outer = cutAt;
    cutAt = Infinity;
    const out = freshIntervalOf(el);
    const { said } = frames.pop()!;
    const settled = cutAt >= depth;
    cutAt = Math.min(outer, settled ? Infinity : cutAt);
    if (settled) {
      known.set(el, out);
      for (const message of said) emit(message);
    }
    return out;
  }

  /** `el`'s intervals, one a begin, worked out afresh. A begin cuts short the interval before it, unless `restart`
   *  says otherwise: `whenNotActive` drops a begin that falls within one, and `never` keeps only the first. */
  function freshIntervalOf(el: Element): Interval[] | null {
    const begins = timesOf(el.getAttribute('begin'), el, 'begins', 0);
    if (begins.length === 0) {
      warn(`${nameOf(el)} has no begin the import can place; it is not imported`);
      return null;
    }
    const endRaw = el.getAttribute('end');
    const ends = endRaw === null ? null : timesOf(endRaw, el, 'ends', null);
    const restart = el.getAttribute('restart')?.trim();
    const out: Interval[] = [];
    for (const begin of restart === 'never' ? begins.slice(0, 1) : begins) {
      const last = out.at(-1);
      if (last && begin < last.end) {
        if (restart === 'whenNotActive') continue;
        last.end = begin;
      }
      const at = intervalFrom(el, begin, endFrom(ends, begin));
      if (at === undefined) return null;
      if (at) out.push(at);
    }
    // A begin that restarts one before it can cut it to nothing.
    const kept = out.filter((at) => at.end > at.begin);
    return kept.length > 0 ? kept : null;
  }

  /** `el`'s interval from `begin` to `end` at most: null where it plays nothing, and undefined where its `dur` plays
   *  nothing at any begin. */
  function intervalFrom(el: Element, begin: number, end: number | null): Interval | null | undefined {
    const durRaw = el.getAttribute('dur');
    const dur = durRaw === null || durRaw.trim() === 'indefinite' ? Infinity : clockValue(durRaw);
    if (dur === null || dur <= 0) {
      warn(`${nameOf(el)} has a dur of "${durRaw}", which plays nothing`);
      return undefined;
    }
    const repeat = el.getAttribute('repeatCount')?.trim();
    const repeatDur = el.getAttribute('repeatDur')?.trim();
    const byCount = repeat === undefined ? undefined : repeat === 'indefinite' ? Infinity : Number(repeat) * dur;
    const byDur = repeatDur === undefined ? undefined : repeatDur === 'indefinite' ? Infinity : clockValue(repeatDur) ?? undefined;
    let active = byCount === undefined && byDur === undefined ? dur : Math.min(byCount ?? Infinity, byDur ?? Infinity);
    if (end !== null) active = Math.min(active, end - begin);
    if (end === begin) warn(`${nameOf(el)} ends where it begins; it plays nothing`);
    active = limited(el, active, warn);
    return Number.isNaN(active) || active <= 0 ? null : { begin, end: begin + active, pass: dur };
  }
  return intervalOf;
}
