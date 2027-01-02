/**
 * The walk down a sequence's steps that gives each its row: a message its
 * text and line, a note its box, a fragment its header and sections. It
 * tracks what spans rows as it goes — open activations, heads created and
 * lifelines destroyed — and collects what each fragment's box must take in.
 */
import { maxOf, minOf, type Rect } from '@weasel-js/geom';
import { boxForContent, contentBox } from '../outline';
import { LABELED } from '../outlineContext';
import { createdHeads, drawnOn, type Columns } from './columns';
import type {
  SeqActivationPlace, SeqFragmentPlace, SeqHeadPlace, SeqMessagePlace, SeqNotePlace, SeqSlot,
} from './layout';
import { SEQ, type SeqMeasure } from './metrics';
import { barEdge, noteEdge, type StepSpans } from './spans';
import type { SeqFragment, SeqMark, SeqMarkRef, SeqMessage, SeqNote, SeqStep, SequenceData, StepPlace } from './types';

/** What {@link walkRows} places; a lifeline's `y1` is `null` when it runs to the foot. */
export interface Rows {
  heads: SeqHeadPlace[];
  lifelines: Lifeline[];
  messages: SeqMessagePlace[];
  activations: SeqActivationPlace[];
  notes: SeqNotePlace[];
  fragments: SeqFragmentPlace[];
  slots: SeqSlot[];
  /** Below the last row. */
  bottom: number;
}

/** A lifeline as the walk tracks it; `y1` is `null` while it runs to the foot. */
type Lifeline = { id: string; x: number; y0: number; y1: number | null; destroyedBy?: StepPlace[] };

/**
 * The least height a note `width` wide takes so that the box its outline keeps clear of the fold
 * ({@link contentBox}, where the specs set its text) is at least `content` tall. Searched between `content` and the
 * outline's own conservative inverse, since the fold grows with the box.
 */
function noteHeight(width: number, content: number): number {
  const fits = (h: number) => contentBox('note', { x: 0, y: 0, width, height: h }, LABELED).height >= content;
  let lo = content;
  let hi = Math.max(content, boxForContent('note', { width, height: content }, LABELED).height);
  if (fits(lo)) return lo;
  for (let i = 0; i < 40 && hi - lo > 1e-3; i++) {
    const mid = (lo + hi) / 2;
    if (fits(mid)) hi = mid;
    else lo = mid;
  }
  return Math.ceil(hi * 1000) / 1000;
}

/** How far apart the slots either side of a step that takes no row (a mark) stand, so each can be aimed at. */
export const SLOT_STEP = 3;

/**
 * Each run of `slots` (one list's, in order) sharing a y spread about it, `SLOT_STEP` apart and in order, the whole
 * run kept within half a row gap so it never reaches a neighboring row's slot.
 */
function spreadSlots(slots: readonly SeqSlot[]): void {
  for (let i = 0; i < slots.length;) {
    let j = i + 1;
    while (j < slots.length && slots[j]!.y === slots[i]!.y) j++;
    const k = j - i;
    const step = Math.min(SLOT_STEP, SEQ.rowGap / 2 / Math.max(k - 1, 1));
    for (let n = i; n < j; n++) slots[n]!.y += (n - i - (k - 1) / 2) * step;
    i = j;
  }
}

type FrameReach = { x0: number; x1: number; bottom: number };

class RowWalk {
  readonly out: Rows = { heads: [], lifelines: [], messages: [], activations: [], notes: [], fragments: [], slots: [], bottom: 0 };
  readonly index: Map<string, number>;
  readonly created: Set<string>;
  readonly lifeline = new Map<string, Lifeline>();
  readonly bars = new Map<string, { y: number; opener: SeqMarkRef }[]>();
  readonly frames: FrameReach[] = [];
  last: { y: number; ends: readonly string[] } | null = null;
  /** The place among `flatSteps` of the step being placed. */
  at = -1;
  y: number;

  constructor(readonly data: SequenceData, readonly m: SeqMeasure, readonly spans: StepSpans, readonly cols: Columns, top: number) {
    this.index = new Map(data.participants.map((p, i) => [p.id, i]));
    this.created = createdHeads(data);
    const shown = data.participants.filter((p) => !this.created.has(p.id));
    const tall = Math.max(SEQ.headMinHeight, maxOf(shown, (p) => cols.heads[this.index.get(p.id)!]!.height));
    for (const p of shown) this.placeHead(p.id, top + tall - cols.heads[this.index.get(p.id)!]!.height, false);
    for (const l of this.lifeline.values()) l.y0 = top + tall;
    this.y = top + tall;
  }

  cx(id: string): number { return this.cols.x[this.index.get(id)!]!; }

  touchParticipant(id: string): void {
    if (this.frames.length === 0) return;
    const half = this.cols.heads[this.index.get(id)!]!.width / 2;
    const x = this.cx(id);
    const depth = this.bars.get(id)?.length ?? 0;
    this.touch(x - half, x + Math.max(half, barEdge(depth, 1)));
  }

  placeHead(id: string, y: number, created: boolean): number {
    const size = this.cols.heads[this.index.get(id)!]!;
    this.out.heads.push({ id, box: { x: this.cx(id) - size.width / 2, y, width: size.width, height: size.height }, created });
    const line = { id, x: this.cx(id), y0: y + size.height, y1: null };
    this.lifeline.set(id, line);
    this.out.lifelines.push(line);
    return y + size.height;
  }

  touch(x0: number, x1: number, bottom = 0): void {
    const frame = this.frames.at(-1);
    if (frame === undefined) return;
    frame.x0 = Math.min(frame.x0, x0);
    frame.x1 = Math.max(frame.x1, x1);
    frame.bottom = Math.max(frame.bottom, bottom);
  }

  touchBox(box: Rect): void {
    this.touch(box.x, box.x + box.width, box.y + box.height);
  }

  open(id: string, y: number, opener: SeqMarkRef): void {
    if (this.at > (this.spans.ends.get(id)?.row ?? Infinity)) return;
    const stack = this.bars.get(id) ?? [];
    stack.push({ y, opener });
    this.bars.set(id, stack);
    this.touchParticipant(id);
  }

  /** The innermost bar on `id` ended at `y`: at least 8 tall, unless `y` is where its lifeline is destroyed, which it never passes. */
  close(id: string, y: number, closer?: SeqMarkRef, atCross = false): void {
    const stack = this.bars.get(id);
    const bar = stack?.pop();
    if (bar === undefined) return;
    const start = bar.y;
    const depth = stack!.length;
    const x = this.cx(id) + barEdge(depth + 1, -1);
    const box = { x, y: start, width: SEQ.barWidth, height: Math.max(y, atCross ? start : start + 8) - start };
    this.touchBox(box);
    this.out.activations.push({ participant: id, depth, box, opener: bar.opener, ...(closer ? { closer } : {}) });
  }

  destroy(id: string, y: number): void {
    const line = this.lifeline.get(id);
    if (line !== undefined) {
      line.y1 = y;
      const half = SEQ.cross / 2;
      this.touch(line.x - half, line.x + half, y + half);
    }
    const stack = this.bars.get(id);
    while (stack !== undefined && stack.length > 0) this.close(id, y, undefined, true);
  }

  steps(list: readonly SeqStep[], parent: StepPlace['parent']): void {
    const own: SeqSlot[] = [];
    const slot = (index: number) => {
      const s = { y: this.y, place: { parent, index } };
      own.push(s);
      this.out.slots.push(s);
    };
    list.forEach((step, index) => {
      slot(index);
      this.at++;
      if (step.kind === 'message') this.message(step);
      else if (step.kind === 'note') this.note(step);
      else if (step.kind === 'fragment') this.fragment(step);
      else this.mark(step, { parent, index });
    });
    slot(list.length);
    spreadSlots(own);
  }

  message(s: SeqMessage): void {
    const span = this.spans.messages.get(this.at);
    if (span === undefined) return;
    this.y += SEQ.rowGap;
    const { text, number } = span;
    const badge = number?.width ?? 0;
    const raised = badge > 0 && s.both && s.head !== 'none';
    const badgeAbove = raised ? badge + Math.max(SEQ.textGap, SEQ.messageCross / 2) : badge / 2;
    const labelGap = badgeAbove + SEQ.textGap;
    const lineY = this.y + Math.max(badgeAbove, text === null ? 0 : text.height + labelGap, 6);
    const self = s.from === s.to;
    const opener = { message: s.id, flag: 'activate' } as const;
    const x1 = this.cx(s.from) + span.x1;
    const x2 = this.cx(s.to) + span.x2;
    const place: SeqMessagePlace = { id: s.id, y: lineY, x1, x2 };
    if (self) place.loopY = lineY + SEQ.loopHeight;
    if (s.activate !== undefined) this.open(s[s.activate], s.activate === 'to' ? place.loopY ?? lineY : lineY, opener);
    if (text !== null) {
      const [left, right] = [this.cx(s.from), this.cx(s.to)].sort((p, q) => p - q);
      const x = self ? x1 + SEQ.textGap + 2 : (left! + span.clear[0] + right! + span.clear[1] - text.width) / 2;
      place.text = { x, y: lineY - labelGap - text.height, ...text };
      this.touchBox(place.text);
    }
    if (number !== undefined) {
      place.number = { n: number.n, box: { x: x1 - badge / 2, y: lineY - badgeAbove, width: badge, height: badge } };
      this.touchBox(place.number.box);
    }
    this.out.messages.push(place);
    this.touchParticipant(s.from);
    this.touchParticipant(s.to);
    const endY = place.loopY ?? lineY;
    this.touch(Math.min(x1, x2), Math.max(x1 + (self ? SEQ.loopWidth : 0), x2), endY);
    if (s.head === 'cross') {
      const half = SEQ.messageCross / 2;
      this.touch(x2 - half, x2 + half, endY + half);
      if (s.both) this.touch(x1 - half, x1 + half, lineY + half);
    }
    const destroys = this.spans.ends.get(s.to)?.row === this.at;
    if (s.deactivate !== undefined) this.close(s[s.deactivate], endY, { message: s.id, flag: 'deactivate' }, destroys && s[s.deactivate] === s.to);
    if (destroys) this.destroy(s.to, endY);
    this.y = raised ? endY : Math.max(endY, lineY + badge / 2);
    this.last = { y: endY, ends: [s.from, s.to] };
  }

  note(s: SeqNote): void {
    const span = this.spans.notes.get(this.at);
    if (span === undefined) return;
    const over = drawnOn(s, this.index);
    this.y += SEQ.rowGap;
    const t = this.m.text(s.text);
    const width = Math.max(SEQ.noteMinWidth, t.width + SEQ.notePad * 2);
    const xs = over.map((id) => this.cx(id));
    const [lo, hi] = [minOf(xs), maxOf(xs)];
    const x = s.side === 'right' ? lo + noteEdge(span, 'right')
      : s.side === 'left' ? lo - noteEdge(span, 'left') - width
      : lo === hi ? lo - width / 2
      : Math.min(lo - SEQ.noteOverhang, (lo + hi) / 2 - width / 2);
    const boxWidth = s.side === undefined && lo !== hi ? Math.max(width, hi - lo + SEQ.noteOverhang * 2) : width;
    const height = noteHeight(boxWidth, t.height + SEQ.notePad * 2);
    const box = { x, y: this.y, width: boxWidth, height };
    this.out.notes.push({ id: s.id, box });
    this.touchBox(box);
    for (const id of over) this.touchParticipant(id);
    this.y += height;
    this.last = null;
  }

  mark(s: SeqMark, at: StepPlace): void {
    if (drawnOn(s, this.index).length === 0) return;
    this.touchParticipant(s.participant);
    const y = this.last?.ends.includes(s.participant) ? this.last.y : this.y + SEQ.rowGap / 2;
    if (s.kind === 'activate') this.open(s.participant, y, { place: at });
    else if (s.kind === 'deactivate') this.close(s.participant, y, { place: at });
    else if (s.kind === 'destroy') {
      if (this.spans.ends.get(s.participant)?.row === this.at) this.destroy(s.participant, y);
      const line = this.lifeline.get(s.participant);
      if (line !== undefined) (line.destroyedBy ??= []).push(at);
    } else if (this.created.has(s.participant) && this.out.heads.every((h) => h.id !== s.participant)) {
      this.y = this.placeHead(s.participant, this.y + SEQ.rowGap, true);
      this.last = null;
    }
  }

  fragment(s: SeqFragment): void {
    this.y += SEQ.rowGap;
    const top = this.y;
    const tabText = s.type === 'region' ? null : this.m.text(s.type, { bold: true });
    const tab = tabText === null ? null : { width: tabText.width + SEQ.tabPad * 2, height: tabText.height + SEQ.tabPad };
    const labels = s.sections.map((sec) => ((sec.label ?? '') === '' ? null : this.m.text(sec.label!)));
    this.y += Math.max(tab?.height ?? 0, (labels[0]?.height ?? 0) + 4, 8);
    const frame = { x0: Infinity, x1: -Infinity, bottom: top };
    this.frames.push(frame);
    const sections: { y: number; height: number }[] = [];
    s.sections.forEach((sec, k) => {
      if (k > 0) {
        this.y += SEQ.rowGap / 2;
        sections.push({ y: this.y, height: 0 });
        this.y += (labels[k]?.height ?? 0) + 4;
      } else sections.push({ y: top, height: 0 });
      // A mark never anchors to a message across the fragment's border, in or out.
      this.last = null;
      this.steps(sec.steps, { fragment: s.id, section: k });
      this.last = null;
    });
    this.frames.pop();
    this.y = Math.max(this.y + SEQ.rowGap / 2, frame.bottom);
    const reach = frame.x0 !== Infinity ? frame : { x0: this.cols.x[0] ?? 0, x1: this.cols.x.at(-1) ?? 0 };
    // The first label sits beside the tab; each later one is centered on its divider.
    const minWidth = Math.max(
      (tab?.width ?? 0) + (labels[0]?.width ?? 0) + SEQ.tabPad * 4,
      ...labels.slice(1).map((l) => (l === null ? 0 : l.width + SEQ.tabPad * 2)),
    );
    const x0 = reach.x0 - SEQ.fragmentPad / 2;
    const width = Math.max(reach.x1 - reach.x0 + SEQ.fragmentPad, minWidth);
    const box = { x: x0, y: top, width, height: this.y - top };
    const place: SeqFragmentPlace = {
      id: s.id, type: s.type, box,
      sections: sections.map((sec, k) => {
        const l = labels[k];
        if (l === null || l === undefined) return { y: sec.y };
        const label = k === 0
          ? { x: x0 + (tab?.width ?? 0) + SEQ.tabPad * 2, y: top + 2, ...l }
          : { x: x0 + width / 2 - l.width / 2, y: sec.y + 2, ...l };
        return { y: sec.y, label };
      }),
    };
    if (tab !== null) place.tab = { x: x0, y: top, ...tab };
    this.out.fragments.push(place);
    this.touch(box.x - SEQ.fragmentNest, box.x + box.width + SEQ.fragmentNest, this.y);
  }
}

/** Each step's row, from `top` down, under heads placed at `top`. */
export function walkRows(data: SequenceData, m: SeqMeasure, spans: StepSpans, cols: Columns, top: number): Rows {
  const walk = new RowWalk(data, m, spans, cols, top);
  walk.steps(data.steps, null);
  const bottom = walk.y + SEQ.rowGap;
  for (const [id, stack] of walk.bars) {
    while (stack.length > 0) walk.close(id, bottom + SEQ.footer);
  }
  // Bars close inner first; drawn in that order an outer bar would cover the one nested in it. Outer ones go first.
  walk.out.activations.sort((p, q) => p.depth - q.depth);
  walk.out.bottom = bottom;
  return walk.out;
}
