/**
 * Where each participant's lifeline stands: far enough from its neighbors
 * that every message's text, every self-message's loop, and every note fits
 * between the lifelines it sits among.
 */
import { maxOf, minOf } from '@weasel-js/geom';
import { SEQ, headSize, type SeqMeasure } from './metrics';
import { noteEdge, type MessageSpan, type NoteSpan, type StepSpans } from './spans';
import type { SeqStep, SequenceData } from './types';

/** A pull between two lifelines: their centers stand at least `room` apart. */
interface Need { a: number; b: number; room: number }

/** Every step, fragments' sections flattened in, in order. */
export function* flatSteps(steps: readonly SeqStep[]): Iterable<SeqStep> {
  for (const s of steps) {
    yield s;
    if (s.kind === 'fragment') for (const section of s.sections) yield* flatSteps(section.steps);
  }
}

/**
 * The participants among `known` that `s` draws on, none for a step layout skips: a message needs both its ends, a note
 * one participant at least, and a mark its own.
 */
export function drawnOn(s: SeqStep, known: { has(id: string): boolean }): readonly string[] {
  if (s.kind === 'message') return known.has(s.from) && known.has(s.to) ? [s.from, s.to] : [];
  if (s.kind === 'note') return s.over.filter((id) => known.has(id));
  if (s.kind === 'fragment') return [];
  return known.has(s.participant) ? [s.participant] : [];
}

/**
 * The participants whose head a `create` draws at its row: each whose first `create` comes before any other step that
 * draws on it. A `create` below such a step is no creation, since that step needs the lifeline already there; its head
 * stays at the top. Authoring refuses to make one, and layout reads one this way.
 */
export function effectiveCreates(data: SequenceData): Map<string, number> {
  const known = new Set(data.participants.map((p) => p.id));
  const named = new Set<string>();
  const created = new Map<string, number>();
  let at = -1;
  for (const s of flatSteps(data.steps)) {
    at++;
    for (const id of drawnOn(s, known)) {
      if (s.kind === 'create' && !named.has(id)) created.set(id, at);
      named.add(id);
    }
  }
  return created;
}

export const createdHeads = (data: SequenceData): Set<string> => new Set(effectiveCreates(data).keys());

export interface LifelineEnd { mark: number; row: number }

/** The first destroy ends a lifeline at the next message it receives, or at the mark itself. */
export function lifelineEnds(steps: readonly SeqStep[], known: { has(id: string): boolean }): Map<string, LifelineEnd> {
  const ends = new Map<string, LifelineEnd>();
  let at = -1;
  for (const step of flatSteps(steps)) {
    at++;
    if (step.kind === 'destroy' && known.has(step.participant) && !ends.has(step.participant)) {
      ends.set(step.participant, { mark: at, row: at });
    } else if (step.kind === 'message' && known.has(step.from)) {
      const end = ends.get(step.to);
      if (end !== undefined && end.row === end.mark) end.row = at;
    }
  }
  return ends;
}

/** The places of marks that draw nothing because the lifeline ended or there is no activation to close. */
export function idleMarks(data: SequenceData): Set<number> {
  const known = new Set(data.participants.map((p) => p.id));
  const ends = lifelineEnds(data.steps, known);
  const open = new Map<string, number>();
  const idle = new Set<number>();
  let at = -1;
  const start = (id: string) => {
    if (at <= (ends.get(id)?.row ?? Infinity)) open.set(id, (open.get(id) ?? 0) + 1);
  };
  const close = (id: string): boolean => {
    const depth = open.get(id) ?? 0;
    if (at > (ends.get(id)?.row ?? Infinity) || depth === 0) return false;
    open.set(id, depth - 1);
    return true;
  };
  for (const s of flatSteps(data.steps)) {
    at++;
    const drawn = drawnOn(s, known).length > 0;
    if (s.kind === 'deactivate' && !(drawn && close(s.participant))) idle.add(at);
    if (!drawn) continue;
    if (s.kind === 'activate') {
      if (at > (ends.get(s.participant)?.row ?? Infinity)) idle.add(at);
      else start(s.participant);
    } else if (s.kind === 'message') {
      if (s.activate !== undefined) start(s[s.activate]);
      if (s.deactivate !== undefined) close(s[s.deactivate]);
    } else if (s.kind === 'destroy' && ends.get(s.participant)?.mark !== at) idle.add(at);
  }
  return idle;
}

/** The room a note needs between lifelines, or past the first or last. */
function noteNeeds(
  over: readonly number[], side: 'left' | 'right' | undefined, width: number, span: NoteSpan, half: (i: number) => number,
): Need[] {
  const [a, b] = [minOf(over), maxOf(over)];
  // What stands on the lifeline before the note's: its head, or bars nested past its head's edge.
  const before = Math.max(half(a - 1), span.before);
  if (side === 'right') return [{ a, b: a + 1, room: noteEdge(span, side) + width + SEQ.noteGap + half(a + 1) }];
  if (side === 'left') return [{ a: a - 1, b: a, room: noteEdge(span, side) + width + SEQ.noteGap + before }];
  if (a === b) return [{ a: a - 1, b: a, room: width / 2 + before + SEQ.noteGap }, { a, b: a + 1, room: width / 2 + half(a + 1) + SEQ.noteGap }];
  return [{ a, b, room: width - SEQ.noteOverhang * 2 }, { a: a - 1, b: a, room: SEQ.noteOverhang + span.before + SEQ.noteGap }];
}

/** The room message `span` from lifeline `a` to `b` needs: for its text clear of the bars at both ends, and its badge of the lifelines beside its sender. */
function messageNeeds(a: number, b: number, span: MessageSpan, half: (i: number) => number): Need[] {
  const badge = span.number?.width ?? 0;
  const room = (span.text?.width ?? 0) + SEQ.textPad * 2 + badge;
  const out: Need[] = a === b
    ? [{ a, b: a + 1, room: span.x1 + SEQ.loopWidth + room + half(a + 1) }]
    : [{ a: Math.min(a, b), b: Math.max(a, b), room: span.clear[0] + room - span.clear[1] }];
  if (badge > 0) {
    out.push(
      { a: a - 1, b: a, room: span.before + SEQ.textPad + badge / 2 - span.x1 },
      { a, b: a + 1, room: span.x1 + badge / 2 + SEQ.textPad + SEQ.barWidth / 2 },
    );
  }
  return out;
}

/** The needs `data`'s steps put between lifelines, by index; `-1` and `n` stand for the margins. */
function needsOf(
  data: SequenceData, m: SeqMeasure, spans: StepSpans, index: ReadonlyMap<string, number>, half: (i: number) => number,
): Need[] {
  // Bars nested on one lifeline stay clear of the next one, whatever messages pass between them.
  const out: Need[] = spans.widest.map((reach, a) => ({ a, b: a + 1, room: reach + SEQ.textPad + SEQ.barWidth / 2 }));
  for (const [b, reach] of spans.beforeCreatedHead) {
    out.push({ a: b - 1, b, room: reach + SEQ.textPad + half(b) });
  }
  let at = -1;
  for (const s of flatSteps(data.steps)) {
    at++;
    const message = spans.messages.get(at);
    const note = spans.notes.get(at);
    if (s.kind === 'message' && message !== undefined) out.push(...messageNeeds(index.get(s.from)!, index.get(s.to)!, message, half));
    else if (s.kind === 'note' && note !== undefined) {
      const over = drawnOn(s, index).map((id) => index.get(id)!);
      out.push(...noteNeeds(over, s.side, Math.max(SEQ.noteMinWidth, m.text(s.text).width + SEQ.notePad * 2), note, half));
    }
  }
  return out;
}

/**
 * The room a label needs between the outer heads of a box spanning multiple lifelines.
 */
function boxLabelNeeds(
  data: SequenceData, m: SeqMeasure, index: ReadonlyMap<string, number>, half: (i: number) => number,
): Need[] {
  const out: Need[] = [];
  for (const box of data.boxes ?? []) {
    const at = box.members.map((id) => index.get(id)).filter((i): i is number => i !== undefined);
    if ((box.label ?? '') === '' || at.length === 0) continue;
    const [a, b] = [minOf(at), maxOf(at)];
    const width = m.text(box.label!).width + SEQ.boxPad * 2;
    if (a < b) out.push({ a, b, room: width - half(a) - half(b) - SEQ.boxPad * 2 });
  }
  return out;
}

/** What {@link columnsOf} places. */
export interface Columns {
  /** Lifeline x by participant index. */
  x: number[];
  heads: { width: number; height: number }[];
  /** The rightmost x anything in a column reaches. */
  right: number;
}

/**
 * Lifeline centers, left to right from `left`: neighbors' heads apart by the
 * column gap, boxes' borders clear of their heads, and every need met by
 * spreading what it lacks over the gaps it spans, narrowest spans first.
 */
export function columnsOf(data: SequenceData, m: SeqMeasure, spans: StepSpans, left: number): Columns {
  const ps = data.participants;
  const heads = ps.map((p) => headSize(p, m));
  const index = new Map(ps.map((p, i) => [p.id, i]));
  const boxOf = new Map<string, string>();
  for (const b of data.boxes ?? []) for (const id of b.members) if (!boxOf.has(id)) boxOf.set(id, b.id);
  const half = (i: number) => (heads[i]?.width ?? 0) / 2;
  const boxPad = (i: number) => (i >= 0 && i < ps.length && boxOf.has(ps[i]!.id) ? SEQ.boxPad : 0);
  const boxHalf = new Map<number, number>();
  for (const b of data.boxes ?? []) {
    const members = new Set(b.members.flatMap((id) => index.get(id) ?? []));
    if (members.size !== 1 || !b.label) continue;
    const [i] = members;
    boxHalf.set(i!, Math.max(boxHalf.get(i!) ?? 0, m.text(b.label).width / 2 + SEQ.boxPad));
  }
  const reach = (i: number) => Math.max(half(i) + boxPad(i), boxHalf.get(i) ?? 0);
  // gaps[i] runs from lifeline i - 1 to lifeline i; gaps[0] from the left margin, gaps[n] to the right one.
  const gaps = Array.from({ length: ps.length + 1 }, (_, i) => {
    if (i === 0) return reach(0);
    if (i === ps.length) return reach(i - 1);
    const split = boxOf.get(ps[i - 1]!.id) !== boxOf.get(ps[i]!.id);
    return half(i - 1) + half(i) + SEQ.columnGap + (split ? reach(i - 1) - half(i - 1) + reach(i) - half(i) : 0);
  });
  const needs = [...needsOf(data, m, spans, index, half), ...boxLabelNeeds(data, m, index, half)].sort((p, q) => (p.b - p.a) - (q.b - q.a));
  for (const { a, b, room } of needs) {
    const lo = Math.max(a, -1) + 1;
    const hi = Math.min(b, ps.length) + 1;
    let have = 0;
    for (let i = lo; i < hi; i++) have += gaps[i]!;
    const lack = room - have;
    if (lack > 0) for (let i = lo; i < hi; i++) gaps[i]! += lack / (hi - lo);
  }
  const x: number[] = [];
  let at = left;
  for (let i = 0; i < ps.length; i++) {
    at += gaps[i]!;
    x.push(at);
  }
  return { x, heads, right: at + gaps[ps.length]! };
}
