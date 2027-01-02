/**
 * How far each step's drawing stands off the lifelines it is on: a message's
 * ends at the activations open when it arrives, its number's badge, and the
 * bars a note has to clear. None of it depends on where the lifelines stand,
 * so the columns are spaced from the same numbers the rows are drawn with.
 */
import { minOf } from '@weasel-js/geom';
import { createdHeads, drawnOn, flatSteps, lifelineEnds, type LifelineEnd } from './columns';
import { SEQ, type SeqMeasure } from './metrics';
import type { SeqMessage, SequenceData } from './types';

/** A message's span. `x1` and `x2` are its `from` and `to` ends, each off its own lifeline. */
export interface MessageSpan {
  x1: number;
  x2: number;
  /** Where the bars open on its left lifeline end, and where those on its right one start, each off its lifeline. */
  clear: readonly [left: number, right: number];
  /** How far right the bars of the lifeline before its `from` end's reach. */
  before: number;
  text: { width: number; height: number } | null;
  number?: { n: number; width: number };
}

/** A note's span: how far right the bars reach on its leftmost lifeline, and on the one before that. */
export interface NoteSpan { own: number; before: number }

/** What {@link stepSpans} reads. */
export interface StepSpans {
  /** By a step's place among `flatSteps`; none for a step layout skips. */
  messages: ReadonlyMap<number, MessageSpan>;
  ends: ReadonlyMap<string, LifelineEnd>;
  notes: ReadonlyMap<number, NoteSpan>;
  /** The bar reach on the previous lifeline when a created head appears, by column. */
  beforeCreatedHead: ReadonlyMap<number, number>;
  /** By participant index, how far right its bars ever reach. */
  widest: readonly number[];
}

/** Where a line from `side` meets a lifeline `depth` activations deep, off the lifeline: the innermost bar's edge. */
export const barEdge = (depth: number, side: 1 | -1): number =>
  (depth === 0 ? 0 : side * (SEQ.barWidth / 2) + (depth - 1) * SEQ.barStep);

/** The spans of `data`'s steps, its activations opened and closed in step order. */
export function stepSpans(data: SequenceData, m: SeqMeasure): StepSpans {
  const index = new Map(data.participants.map((p, i) => [p.id, i]));
  const ends = lifelineEnds(data.steps, index);
  let at = -1;
  const depth = data.participants.map(() => 0);
  const widest = data.participants.map(() => 0);
  const messages = new Map<number, MessageSpan>();
  const notes = new Map<number, NoteSpan>();
  const created = createdHeads(data);
  const beforeCreatedHead = new Map<number, number>();
  const reach = (i: number) => barEdge(depth[i] ?? 0, 1);
  const open = (id: string) => {
    if (at > (ends.get(id)?.row ?? Infinity)) return;
    const i = index.get(id)!;
    depth[i]!++;
    widest[i] = Math.max(widest[i]!, reach(i));
  };
  const close = (id: string) => {
    const i = index.get(id)!;
    depth[i] = Math.max(0, depth[i]! - 1);
  };
  let number = data.autonumber;

  const message = (s: SeqMessage): MessageSpan => {
    const [from, to] = [index.get(s.from)!, index.get(s.to)!];
    // Each end meets the bar open when it arrives: a bar started at the `to` end takes the line's arrival, not its
    // departure, so a self-message's loop leaves the bar it was on and returns to the new one.
    if (s.activate === 'from') open(s.from);
    const x1 = barEdge(depth[from]!, to < from ? -1 : 1);
    if (s.activate === 'to') open(s.to);
    const x2 = barEdge(depth[to]!, to > from ? -1 : 1);
    const span: MessageSpan = {
      x1, x2, clear: [reach(Math.min(from, to)), depth[Math.max(from, to)]! > 0 ? barEdge(1, -1) : 0], before: reach(from - 1),
      text: (s.text ?? '') === '' ? null : m.text(s.text!),
    };
    if (number !== undefined) {
      const { width, height } = m.text(String(number), { fontSize: Math.max(8, m.font.fontSize - 2) });
      span.number = { n: number, width: Math.max(16, Math.max(width, height) + 6) };
      number++;
    }
    if (s.deactivate !== undefined) close(s[s.deactivate]);
    if (ends.get(s.to)?.row === at) depth[to] = 0;
    return span;
  };

  for (const s of flatSteps(data.steps)) {
    at++;
    const on = drawnOn(s, index);
    if (on.length === 0) continue;
    if (s.kind === 'message') messages.set(at, message(s));
    else if (s.kind === 'note') {
      const first = minOf(on, (id) => index.get(id)!);
      notes.set(at, { own: reach(first), before: reach(first - 1) });
    } else if (s.kind === 'activate') open(s.participant);
    else if (s.kind === 'deactivate') close(s.participant);
    else if (s.kind === 'destroy' && ends.get(s.participant)?.row === at) depth[index.get(s.participant)!] = 0;
    else if (s.kind === 'create' && created.delete(s.participant)) {
      const column = index.get(s.participant)!;
      if (column > 0) beforeCreatedHead.set(column, reach(column - 1));
    }
  }
  return { messages, notes, widest, beforeCreatedHead, ends };
}

/** Where a note on `side` of a lifeline starts, off the lifeline: past the bars open on that side. */
export const noteEdge = (span: NoteSpan, side: 'left' | 'right'): number =>
  SEQ.noteGap + (side === 'right' ? Math.max(SEQ.barWidth / 2, span.own) : SEQ.barWidth / 2);
