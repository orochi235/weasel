/**
 * `sequenceSpecs` — a sequence diagram as scene specs: one root holding the
 * `SequenceData`, and every part drawn from it as a child the root owns. The
 * parts take no press of their own; an edit replaces the root's data and
 * builds them again.
 */
import { normalizeBoxMembership } from './boxMembership';
import { RIGID_POSE_COMPOSITION, localizeWorldPoses, type PoseComposition, type RectPose } from '@weasel-js/core';
import type { Vec2 } from '@weasel-js/core/math';
import { getOwn } from '@weasel-js/registry';
import type { MeasureRowText } from '../body';
import { withColors } from '../dataColors';
import type { DiagramSceneData, DiagramSpec, NodeStyle } from '../dataTypes';
import { contentBox, type Outline } from '../outline';
import { LABELED } from '../outlineContext';
import { diagramThemeFrom, roleEdgeStyle, roleStyle, themeFont } from '../theme/resolve';
import type { DiagramTheme } from '../theme/types';
import { sequenceLayout, type SequenceLayout } from './layout';
import { SEQ } from './metrics';
import { escapeSeqId, seqPartId } from './partId';
import { withSectionIds } from './sectionIds';
import type { SeqPartKind, SeqPartTrait, SequenceGeometry } from './trait';
import type { SeqMarkRef, SeqMessage, SeqStep, SeqTextTarget, SequenceData } from './types';
import { flatSteps } from './columns';
import type { Rect } from '@weasel-js/geom';

/** The theme role each kind of part is drawn in, where its data names none. */
export const SEQUENCE_ROLES = { note: 'warning', number: 'accent' } as const;

/** Options for {@link sequenceSpecs}. */
export interface SequenceSpecsOptions<TLayer extends string = 'main'> {
  /** The root's id; every part's id starts with it. */
  id: string;
  /** Where the diagram's top-left corner stands. Default the origin. */
  at?: Vec2;
  /** Default `'main'`. */
  layer?: TLayer;
  /** Default the night theme. */
  theme?: DiagramTheme;
  /** Default the theme's face. */
  font?: { fontFamily: string; fontSize: number };
  /** Measures text. Default an estimate from character count. */
  measure?: MeasureRowText;
  /** How the scene folds a child's pose into its parent's. Default `RIGID_POSE_COMPOSITION`. */
  composition?: PoseComposition<RectPose>;
}

const DASH = [6, 4];
const LIFELINE_DASH = [4, 4];
const MARKERS = { arrow: 'arrow', open: 'arrow-open', cross: null, none: null } as const;

type Font = { fontFamily: string; fontSize: number };

class PartSpecs {
  readonly specs: DiagramSpec[] = [];

  constructor(readonly root: string, readonly at: Vec2, readonly font: Font) {}

  place(r: Rect): RectPose {
    return { x: this.at.x + r.x, y: this.at.y + r.y, width: r.width, height: r.height };
  }

  push(id: string, seq: Omit<SeqPartTrait, 'root'>, r: Rect, data: Omit<DiagramSceneData, 'diagram'> & { diagram?: object }): void {
    this.specs.push({
      id: `${this.root}/${id}` as never, kind: 'mark', layer: 'main', parent: this.root as never, pickable: false, pose: this.place(r),
      data: { ...data, diagram: { ...data.diagram, seq: { root: this.root, ...seq, key: id } } } as DiagramSceneData,
    });
  }

  body(id: string, part: SeqPartKind, of: string | undefined, r: Rect, outline: Outline, style: NodeStyle, dash?: number[]): void {
    const lines = dash ?? style.dash;
    this.push(id, { part, ...(of !== undefined ? { id: of } : {}) }, r, {
      diagram: { outline },
      fill: { paint: { color: style.fill } },
      stroke: { paint: { color: style.stroke }, width: style.strokeWidth ?? 1.5, ...(lines !== undefined && lines.length > 0 ? { dash: lines } : {}) },
    });
  }

  line(id: string, part: SeqPartKind, of: string | undefined, r: Rect, d: string, stroke: DiagramSceneData['stroke'], fill?: string): void {
    this.push(id, { part, ...(of !== undefined ? { id: of } : {}) }, r, {
      diagram: { mark: { d } }, stroke, ...(fill !== undefined ? { fill: { paint: { color: fill } } } : {}),
    });
  }

  /** The marks the part just pushed draws, onto its trait. */
  marks(refs: readonly SeqMarkRef[]): void {
    const seq = (this.specs.at(-1)!.data as { diagram: { seq: SeqPartTrait } }).diagram.seq;
    seq.marks = refs;
  }

  /** Text an edit sets through `of` when it is a target, or text drawn for the participant or step `of` names. */
  text(id: string, r: Rect, text: string, color: string, of: SeqTextTarget | string, face: { fontSize?: number; fontWeight?: number } = {}, centered = true): void {
    // A hair wider than measured, so the painter never breaks a line the layout kept whole.
    const box = { ...r, x: r.x - 1, width: r.width + 2 };
    this.push(id, { part: 'text', ...(typeof of === 'string' ? { id: of } : { target: of }) }, box, {
      text, style: { ...this.font, ...(centered ? { align: 'center' as const } : {}), ...face }, verticalAlign: 'center', fill: { paint: { color } },
    });
  }
}

/** The head and lifeline of each participant, and the X where one was destroyed. */
function participantSpecs(out: PartSpecs, data: SequenceData, layout: SequenceLayout, theme: DiagramTheme): void {
  for (const l of layout.lifelines) {
    const p = data.participants.find((q) => q.id === l.id)!;
    const style = withColors(roleStyle(theme, p.style), p.colors);
    out.line(seqPartId('life', l.id), 'lifeline', l.id, { x: l.x - 1, y: l.y0, width: 2, height: Math.max(l.y1 - l.y0, 0) }, 'M0.5 0V1',
      { paint: { color: style.stroke }, width: 1, dash: LIFELINE_DASH });
  }
  for (const [i, a] of layout.activations.entries()) {
    const p = data.participants.find((q) => q.id === a.participant)!;
    out.body(seqPartId('act', i), 'activation', a.participant, a.box, 'rect', withColors(roleStyle(theme, p.style), p.colors));
    out.marks(a.closer ? [a.opener, a.closer] : [a.opener]);
  }
  for (const l of layout.lifelines) {
    if (!l.destroyed) continue;
    const p = data.participants.find((q) => q.id === l.id)!;
    const style = withColors(roleStyle(theme, p.style), p.colors);
    const c = SEQ.cross;
    out.line(seqPartId('destroy', l.id), 'destroy', l.id, { x: l.x - c / 2, y: l.y1 - c / 2, width: c, height: c }, 'M0 0L1 1M1 0L0 1',
      { paint: { color: style.stroke }, width: 2 });
    if (l.destroyedBy) out.marks(l.destroyedBy.map((place) => ({ place })));
  }
}

function headSpecs(out: PartSpecs, data: SequenceData, layout: SequenceLayout, theme: DiagramTheme): void {
  for (const h of layout.heads) {
    const p = data.participants.find((q) => q.id === h.id)!;
    const style = withColors(roleStyle(theme, p.style), p.colors);
    const outline = p.outline ?? 'rect';
    out.body(seqPartId('head', p.id), 'head', p.id, h.box, outline, style);
    out.text(seqPartId('head', p.id, '/text'), contentBox(outline, h.box, LABELED), p.label ?? p.id, style.text, { participant: p.id });
  }
}

/** What draws message `msg` placed at `at`: its line, and a cross at each end it has one. */
export function messagePaths(at: SequenceLayout['messages'][number], msg: Pick<SeqMessage, 'head' | 'both'>): { suffix: string; box: Rect; path: string }[] {
  const line = at.loopY !== undefined
    ? { box: { x: at.x1, y: at.y, width: SEQ.loopWidth, height: at.loopY - at.y }, path: `M0 0H1V1H${(at.x2 - at.x1) / SEQ.loopWidth}` }
    : { box: { x: Math.min(at.x1, at.x2), y: at.y, width: Math.abs(at.x2 - at.x1), height: 0 },
      path: at.x2 >= at.x1 ? 'M0 0H1' : 'M1 0H0' };
  const parts = [{ suffix: '', ...line }];
  const cross = (suffix: string, x: number, y: number) => {
    const c = SEQ.messageCross;
    parts.push({ suffix, box: { x: x - c / 2, y: y - c / 2, width: c, height: c }, path: 'M0 0L1 1M1 0L0 1' });
  };
  if (msg.head === 'cross') {
    cross('/cross', at.x2, at.loopY ?? at.y);
    if (msg.both) cross('/cross:from', at.x1, at.y);
  }
  return parts;
}

function emptyLabel(center: number, y: number, fontSize: number): Rect {
  return { x: center - fontSize, y, width: fontSize * 2, height: fontSize };
}

function messageSpecs(out: PartSpecs, steps: readonly SeqStep[], layout: SequenceLayout, theme: DiagramTheme): void {
  const byId = new Map(layout.messages.map((m) => [m.id, m]));
  const edge = roleEdgeStyle(theme);
  const width = edge.width ?? 1.5;
  for (const msg of flatSteps(steps)) {
    const at = msg.kind === 'message' ? byId.get(msg.id) : undefined;
    if (at === undefined || msg.kind !== 'message') continue;
    const s = msg;
    const marker = getOwn(MARKERS, msg.head) ?? null;
    const stroke = {
      paint: { color: edge.stroke }, width, ...(msg.line === 'dashed' ? { dash: DASH } : {}),
      ...(marker !== null ? { markerEnd: marker } : {}), ...(marker !== null && msg.both ? { markerStart: marker } : {}),
    };
    for (const part of messagePaths(at, msg)) {
      out.line(seqPartId('msg', s.id, part.suffix), 'message', s.id, part.box, part.path,
        part.suffix === '' ? stroke : { paint: { color: edge.stroke }, width });
    }
    const self = msg.from === msg.to;
    const center = self ? at.x1 + SEQ.loopWidth / 2 : (at.x1 + at.x2) / 2;
    const label = at.text ?? emptyLabel(center, at.y - SEQ.textGap - out.font.fontSize, out.font.fontSize);
    out.text(seqPartId('msg', s.id, '/text'), label, msg.text ?? '', edge.label ?? edge.stroke, { step: s.id }, {}, !self);
    if (at.number) {
      const style = roleStyle(theme, SEQUENCE_ROLES.number);
      out.body(seqPartId('msg', s.id, '/number'), 'number', s.id, at.number.box, 'ellipse', style);
      out.text(seqPartId('msg', s.id, '/number/text'), at.number.box, String(at.number.n), style.text, s.id, { fontSize: Math.max(8, out.font.fontSize - 2) });
    }
  }
}

function noteSpecs(out: PartSpecs, steps: readonly SeqStep[], layout: SequenceLayout, theme: DiagramTheme): void {
  const byId = new Map(layout.notes.map((n) => [n.id, n]));
  const style = roleStyle(theme, SEQUENCE_ROLES.note);
  for (const s of flatSteps(steps)) {
    const at = s.kind === 'note' ? byId.get(s.id) : undefined;
    if (at === undefined || s.kind !== 'note') continue;
    out.body(seqPartId('note', s.id), 'note', s.id, at.box, 'note', style);
    out.text(seqPartId('note', s.id, '/text'), contentBox('note', at.box, LABELED), s.text, style.text, { step: s.id });
  }
}

/**
 * A fragment's or box's style: the theme's container under its own colors. Its border defaults to a solid one unit,
 * where the colors name no width or dash of their own.
 */
const frameStyle = (theme: DiagramTheme, base: Partial<NodeStyle>, colors: Partial<NodeStyle> | undefined): NodeStyle =>
  withColors({ ...theme.container, strokeWidth: 1, dash: [], ...base }, colors);

function fragmentSpecs(out: PartSpecs, steps: readonly SeqStep[], layout: SequenceLayout, theme: DiagramTheme, boxesOnly: boolean): void {
  const byId = new Map(layout.fragments.map((f) => [f.id, f]));
  for (const s of flatSteps(steps)) {
    const at = s.kind === 'fragment' ? byId.get(s.id) : undefined;
    if (at === undefined || s.kind !== 'fragment') continue;
    const style = frameStyle(theme, s.type === 'region' ? {} : { fill: 'transparent' }, s.colors);
    const width = style.strokeWidth ?? 1;
    if (boxesOnly) {
      out.body(seqPartId('frag', s.id), 'fragment', s.id, at.box, 'rect', style);
      continue;
    }
    at.sections.forEach((sec, k) => {
      const section = s.sections[k]!;
      const sectionKey = escapeSeqId(section.id);
      if (k > 0) {
        out.line(seqPartId('frag', s.id, `/divider:${sectionKey}`), 'divider', s.id, { x: at.box.x, y: sec.y, width: at.box.width, height: 0 }, 'M0 0H1',
          { paint: { color: style.stroke }, width, dash: DASH });
      }
      const center = k === 0
        ? at.box.x + (at.tab?.width ?? 0) + SEQ.tabPad * 2 + out.font.fontSize
        : at.box.x + at.box.width / 2;
      const label = sec.label ?? emptyLabel(center, sec.y + (k === 0 ? 2 : 0), out.font.fontSize);
      out.text(seqPartId('frag', s.id, `/label:${sectionKey}`), label, section.label ?? '', style.text, { fragment: s.id, section: section.id });
    });
    if (at.tab) {
      const dash = style.dash !== undefined && style.dash.length > 0 ? { dash: style.dash } : {};
      out.line(seqPartId('frag', s.id, '/tab'), 'fragment', s.id, at.tab, 'M0 0H1V0.6L0.85 1H0Z', { paint: { color: style.stroke }, width, ...dash },
        s.colors?.fill ?? theme.container.fill);
      out.text(seqPartId('frag', s.id, '/type'), at.tab, s.type, style.text, s.id, { fontWeight: 700 });
    }
  }
}

function boxSpecs(out: PartSpecs, data: SequenceData, layout: SequenceLayout, theme: DiagramTheme): void {
  for (const b of layout.boxes) {
    const own = data.boxes?.find((q) => q.id === b.id);
    const style = frameStyle(theme, {}, own?.colors);
    out.body(seqPartId('box', b.id), 'box', b.id, b.box, 'rect', style);
    const label = b.label ?? emptyLabel(b.box.x + b.box.width / 2, b.box.y + 2, out.font.fontSize);
    out.text(seqPartId('box', b.id, '/text'), label, own?.label ?? '', style.text, { box: b.id });
  }
}

/** What a root keeps of its layout for the editing to read. */
const geometryOf = (layout: SequenceLayout): SequenceGeometry => ({
  columns: layout.columns, slots: layout.slots, messages: layout.messages, notes: layout.notes,
  heads: layout.heads.map(({ id, box }) => ({ id, box })),
  fragments: layout.fragments.map(({ id, box, tab }) => ({ id, grip: tab ?? { ...box, height: Math.min(box.height, SEQ.rowGap) } })),
  boxes: layout.boxes.map(({ id, box, label }) => ({ id, grip: { ...box, height: (label?.height ?? 0) + SEQ.boxPad } })),
  marks: [
    ...layout.activations.map((a, i) => ({ id: seqPartId('act', i), grip: a.box })),
    ...layout.lifelines.flatMap((l) => (l.destroyedBy === undefined ? [] : [{ id: seqPartId('destroy', l.id), grip: crossGrip(l.x, l.y1) }])),
  ],
});

/** A destruction's cross, grown to a size a pointer can take. */
const crossGrip = (x: number, y: number): Rect => {
  const c = Math.max(SEQ.cross, 12);
  return { x: x - c / 2, y: y - c / 2, width: c, height: c };
};

function assertUniqueIds(entities: Iterable<{ id: string }>, kind: 'participants' | 'boxes' | 'sections'): void {
  const ids = new Set<string>();
  for (const { id } of entities) {
    if (ids.has(id)) throw new Error(`sequenceSpecs: two ${kind} share the id "${id}"`);
    ids.add(id);
  }
}

/**
 * The root and parts of a sequence diagram: its root at `at`, sized to the
 * layout, holding `data`; boxes, fragments, lifelines, activations, messages,
 * notes, and heads drawn over one another in that order, each from the
 * theme's roles, its own colors over them. Throws on a side note naming other
 * than one participant, and when two steps share an id,
 * whatever their kinds (a message and a note both `request`), or two
 * participants or two boxes do.
 */
export function sequenceSpecs<TLayer extends string = 'main'>(data: SequenceData, opts: SequenceSpecsOptions<TLayer>): DiagramSpec<TLayer>[] {
  data = withSectionIds(data);
  assertUniqueIds(data.participants, 'participants');
  if (data.boxes !== undefined) assertUniqueIds(data.boxes, 'boxes');
  data = normalizeBoxMembership(data);
  const stepIds = new Set<string>();
  for (const s of flatSteps(data.steps)) {
    if (s.kind === 'fragment') assertUniqueIds(s.sections, 'sections');
    if (s.kind === 'note' && s.side !== undefined && s.over.length !== 1) {
      throw new Error(`sequenceSpecs: note "${s.id}" stands ${s.side} of ${s.over.length} participants; a side note names one`);
    }
    if (s.kind !== 'message' && s.kind !== 'note' && s.kind !== 'fragment') continue;
    if (stepIds.has(s.id)) throw new Error(`sequenceSpecs: two steps share the id "${s.id}"`);
    stepIds.add(s.id);
  }
  const theme = opts.theme ?? diagramThemeFrom(undefined);
  const font = opts.font ?? themeFont(theme);
  const layout = sequenceLayout(data, { font, ...(opts.measure ? { measure: opts.measure } : {}) });
  const at = opts.at ?? { x: 0, y: 0 };
  const out = new PartSpecs(opts.id, at, font);
  out.specs.push({
    id: opts.id as never, kind: 'mark', layer: 'main', pose: out.place({ x: 0, y: 0, width: layout.width, height: layout.height }),
    data: { diagram: { sequence: data, geometry: geometryOf(layout), ...(opts.font ? { font: { ...opts.font } } : {}) } } as DiagramSceneData,
  });
  boxSpecs(out, data, layout, theme);
  fragmentSpecs(out, data.steps, layout, theme, true);
  participantSpecs(out, data, layout, theme);
  messageSpecs(out, data.steps, layout, theme);
  noteSpecs(out, data.steps, layout, theme);
  headSpecs(out, data, layout, theme);
  fragmentSpecs(out, data.steps, layout, theme, false);
  const made = new Set<string>();
  for (const spec of out.specs) {
    const id = String(spec.id);
    if (made.has(id)) throw new Error(`sequenceSpecs: two parts would share the scene id "${id}"`);
    made.add(id);
  }
  const layer = (opts.layer ?? 'main') as TLayer;
  return localizeWorldPoses(out.specs, opts.composition ?? RIGID_POSE_COMPOSITION).map((s) => ({ ...s, layer })) as DiagramSpec<TLayer>[];
}
