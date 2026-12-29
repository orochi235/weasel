/**
 * `sequenceLayout` — where every part of a sequence diagram stands, in the
 * diagram's own frame (its top-left at the origin). Pure geometry: the specs
 * draw it, the editing reads it back to place a drop.
 */
import { normalizeBoxMembership } from './boxMembership';
import { unionRects, maxOf, type Rect } from '@weasel-js/geom';
import type { MeasureRowText } from '../body';
import { columnsOf } from './columns';
import { SEQ, seqMeasure } from './metrics';
import { walkRows } from './rows';
import { stepSpans } from './spans';
import type { SeqFragment, SeqMarkRef, SequenceData, StepPlace } from './types';

/** Options for {@link sequenceLayout}. */
export interface SequenceLayoutOptions {
  /** Measures text. Default an estimate from character count. */
  measure?: MeasureRowText;
  /** The face text is set in. Default 12px sans-serif. */
  font?: { fontFamily: string; fontSize: number };
}

/** A head: at the top, or at its `create` row. */
export interface SeqHeadPlace { id: string; box: Rect; created: boolean }
/** A lifeline, from under its head to the foot, or to where it was destroyed: by the `destroy` marks at `destroyedBy`, every one that names it. */
export interface SeqLifelinePlace { id: string; x: number; y0: number; y1: number; destroyed: boolean; destroyedBy?: readonly StepPlace[] }
/** A message's line from `x1` (its `from` end) to `x2`, at `y`; a self-message loops right from `x1` and down to `loopY`, and returns to `x2`. */
export interface SeqMessagePlace {
  id: string; y: number; x1: number; x2: number; loopY?: number; text?: Rect; number?: { n: number; box: Rect };
}
/** An activation bar, with what opened it and what closed it; one the diagram's end closed has no `closer`. */
export interface SeqActivationPlace { participant: string; depth: number; box: Rect; opener: SeqMarkRef; closer?: SeqMarkRef }
/** A note's box. */
export interface SeqNotePlace { id: string; box: Rect }
/** A fragment's box, its type tab (none for a `region`), and each section's top and label. */
export interface SeqFragmentPlace {
  id: string; type: SeqFragment['type']; box: Rect; tab?: Rect; sections: { y: number; label?: Rect }[];
}
/** A box around some participants' columns (`SeqBox`): its outline and its label. */
export interface SeqBoxPlace { id: string; box: Rect; label?: Rect }
/** Where a dragged step dropped at `y` would go. */
export interface SeqSlot { y: number; place: StepPlace }

/** Every part of a sequence, placed. */
export interface SequenceLayout {
  width: number;
  height: number;
  /** Lifeline x by participant, in data order. */
  columns: readonly { id: string; x: number }[];
  heads: readonly SeqHeadPlace[];
  lifelines: readonly SeqLifelinePlace[];
  messages: readonly SeqMessagePlace[];
  activations: readonly SeqActivationPlace[];
  notes: readonly SeqNotePlace[];
  fragments: readonly SeqFragmentPlace[];
  boxes: readonly SeqBoxPlace[];
  /** Every place a step can be dropped, top to bottom. */
  slots: readonly SeqSlot[];
}

/**
 * Lays `data` out: lifelines spaced to the widest text between neighbors, a
 * row per step sized to its text, self-messages looped, heads started at
 * their `create` and lifelines ended at their `destroy`, nested activations
 * stepped right, and each fragment boxed over the lifelines its steps touch.
 */
export function sequenceLayout(data: SequenceData, opts: SequenceLayoutOptions = {}): SequenceLayout {
  data = normalizeBoxMembership(data);
  const m = seqMeasure(opts.measure, opts.font);
  const known = new Set(data.participants.map((p) => p.id));
  const held = (data.boxes ?? []).filter((b) => b.members.some((id) => known.has(id)));
  const boxLabelHeight = Math.max(0, maxOf(held, (b) => ((b.label ?? '') === '' ? 0 : m.text(b.label!).height + 4)));
  const spans = stepSpans(data, m);
  const cols = columnsOf(data, m, spans, SEQ.margin);
  const top = SEQ.margin + (held.length > 0 ? SEQ.boxPad : 0) + boxLabelHeight;
  const rows = walkRows(data, m, spans, cols, top);
  const columns = data.participants.map((p, i) => ({ id: p.id, x: cols.x[i]! }));
  const foot = rows.bottom + SEQ.footer;
  const lifelines = rows.lifelines.map((l) => ({ ...l, y1: l.y1 ?? foot, destroyed: l.y1 !== null }));
  const boxes = held.map((b): SeqBoxPlace => {
    const around = unionRects(rows.heads.filter((h) => b.members.includes(h.id)).map((h) => h.box))!;
    const label = (b.label ?? '') === '' ? null : m.text(b.label!);
    // Wide enough for its label, which `columnsOf` leaves room for beside its neighbors.
    const width = Math.max(around.width + SEQ.boxPad * 2, (label?.width ?? 0) + SEQ.boxPad * 2);
    const x = around.x + around.width / 2 - width / 2;
    const y = SEQ.margin;
    const box = { x, y, width, height: foot + SEQ.boxPad - y };
    return { id: b.id, box, ...(label ? { label: { x: x + (width - label.width) / 2, y: y + 2, ...label } } : {}) };
  });
  const placed = [
    ...rows.heads.map((h) => h.box), ...rows.notes.map((n) => n.box), ...rows.fragments.map((f) => f.box), ...boxes.map((b) => b.box),
    ...rows.activations.map((a) => a.box),
    ...rows.fragments.flatMap((f) => [...(f.tab ? [f.tab] : []), ...f.sections.flatMap((s) => s.label ? [s.label] : [])]),
    ...boxes.flatMap((b) => b.label ? [b.label] : []),
    ...rows.messages.flatMap((msg) => [...(msg.text ? [msg.text] : []), ...(msg.number ? [msg.number.box] : [])]),
  ];
  const lines = rows.messages.map((m) => {
    const x = Math.min(m.x1, m.x2);
    return { x, y: m.y, width: (m.loopY === undefined ? Math.max(m.x1, m.x2) : m.x1 + SEQ.loopWidth) - x, height: (m.loopY ?? m.y) - m.y };
  });
  const ink = unionRects([...placed, ...lines]);
  const shift = Math.max(0, SEQ.margin - (ink?.x ?? SEQ.margin));
  for (const rect of placed) rect.x += shift;
  for (const point of [...columns, ...lifelines]) point.x += shift;
  for (const msg of rows.messages) {
    msg.x1 += shift;
    msg.x2 += shift;
  }
  const right = Math.max(cols.right, ink === null ? 0 : ink.x + ink.width) + shift;
  const bottom = Math.max(foot, ink === null ? 0 : ink.y + ink.height);
  return {
    width: Math.ceil(right + SEQ.margin),
    height: Math.ceil(bottom + SEQ.margin),
    columns, heads: rows.heads, lifelines, messages: rows.messages, activations: rows.activations, notes: rows.notes,
    fragments: rows.fragments, boxes, slots: rows.slots,
  };
}
