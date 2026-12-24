/**
 * Laying a built body out again once its text changes size. A body whose
 * rows are all text, a header, or dividers records how it stacks them (`DiagramNode.body`),
 * and each text row records its place (`bodyRow`), so the rows can be read
 * back from the scene and handed to the same layout `buildBody` used.
 */
import {
  DEFAULT_BODY_ALIGN, DEFAULT_BODY_GAP, DEFAULT_BODY_PADDING, headerOf, layoutBody, rowHeights, stackRows, type BodySpec, type MeasureRowText, type Row, type RowBox, type RowTextStyle,
} from './body';
import { growToFit } from './bodyFit';
import { headerPadOf, measureRow } from './bodyMeasure';
import type { Bounds } from './outline';
import type { BodyDivider, BodyLayout, BodyRoom, DiagramNode, FixedBody, HeaderBand } from './types';
import { rectsEqual, type Rect } from '@weasel-js/geom';

/** The `body` record a body built from `spec` carries, or the `fixed` one of a body that cannot be laid
 *  out again from its text: one with a `ports` or `slot` row, or with port labels drawn outside it. */
export function bodyLayoutOf(spec: BodySpec, trait: DiagramNode, measure?: MeasureRowText): { body: BodyLayout } | { fixed: FixedBody } {
  const spacing = { padding: spec.padding ?? DEFAULT_BODY_PADDING, gap: spec.gap ?? DEFAULT_BODY_GAP, verticalAlign: spec.verticalAlign ?? DEFAULT_BODY_ALIGN };
  if (trait.margin !== undefined || !spec.rows.every((r) => r.kind === 'header' || r.kind === 'label' || r.kind === 'field' || r.kind === 'divider')) {
    const rows = spec.rows.flatMap((row, index) => (row.kind === 'ports' || row.kind === 'slot' || row.kind === 'divider' ? [{ index, row }] : []));
    return { fixed: { ...spacing, rows } };
  }
  const dividers = dividersOf(spec.rows);
  const rooms = roomsOf(spec.rows);
  return {
    body: {
      ...spacing, rows: spec.rows.length,
      heights: rowHeights(spec, measure), ...(dividers.length > 0 ? { dividers } : {}), ...(rooms.length > 0 ? { rooms } : {}),
    },
  };
}

function roomsOf(rows: readonly Row[]): BodyRoom[] {
  return rows.flatMap((r, index) => (r.kind === 'field' && r.room !== undefined ? [{ index, room: r.room }] : []));
}

/** The row a text node stands for: the field `label` names (its `bodyField`), with the value after
 *  the label and the room it was built with, or a plain label once its label has been edited away. */
function textRow(text: string, style: RowTextStyle, label: unknown, room: string | undefined): Row {
  const prefix = typeof label === 'string' ? `${label}: ` : null;
  if (prefix === null || !text.startsWith(prefix)) return { kind: 'label', text, style };
  return { kind: 'field', label: label as string, value: text.slice(prefix.length), style, ...(room !== undefined ? { room } : {}) };
}

const dividerRow = (d: BodyDivider): Row => (d.inset === undefined ? { kind: 'divider' } : { kind: 'divider', inset: d.inset });

function dividersOf(rows: readonly Row[]): BodyDivider[] {
  return rows.flatMap((r, index) => (r.kind !== 'divider' ? [] : [r.inset === undefined ? { index } : { index, inset: r.inset }]));
}

/** `trait`'s rows with no text to measure: each divider as itself, a header as an empty one, and
 *  every other row as a slot. Null for a body saved without its heights. */
function recordedRows(trait: DiagramNode): Row[] | null {
  const layout = trait.body;
  if (layout?.heights === undefined) return null;
  const dividers = new Map((layout.dividers ?? []).map((d) => [d.index, d]));
  return layout.heights.map((height, i): Row => {
    if (i === 0 && trait.header !== undefined) return { kind: 'header', text: '', ...(trait.header.aside ? { aside: '' } : {}) };
    const d = dividers.get(i);
    return d === undefined ? { kind: 'slot', height } : dividerRow(d);
  });
}

/** Where a built body's rows go when it is at `box`, from the row heights its trait records. Null
 *  for a body that records none. */
export function recordedLayout(trait: DiagramNode, box: Bounds): RowBox[] | null {
  const layout = trait.body;
  const rows = recordedRows(trait);
  if (layout === undefined || rows === null || trait.outline === undefined) return null;
  const spec = { outline: trait.outline, rows, padding: layout.padding, gap: layout.gap, verticalAlign: layout.verticalAlign };
  return stackRows(spec, box, layout.heights!, trait.header);
}

type TextData = {
  text?: unknown; bodyRow?: unknown; bodyAside?: unknown; bodyField?: unknown;
  style?: { fontSize?: number; fontFamily?: string; fontWeight?: number; fontStyle?: string; letterSpacing?: number };
};

/** A scene as {@link relayoutBodies} reads and writes it. */
export interface RelayoutScene {
  get(id: never): { pose: unknown; data: unknown } | undefined;
  childrenOf(id: never): readonly string[];
  setPose(id: never, pose: never): void;
  update(id: never, patch: never): void;
  /** A body is left as it is while it or one of its rows is locked. */
  isLocked?(id: never): boolean;
}

const rowStyle = (s: TextData['style']): RowTextStyle => ({
  ...(s?.fontSize !== undefined ? { fontSize: s.fontSize } : {}),
  ...(s?.fontFamily !== undefined ? { fontFamily: s.fontFamily } : {}),
  ...(s?.fontWeight === 700 ? { bold: true } : s?.fontWeight !== undefined && s.fontWeight !== 400 ? { weight: s.fontWeight } : {}),
  ...(s?.fontStyle === 'italic' ? { italic: true } : {}),
  ...(s?.letterSpacing ? { tracking: s.letterSpacing / (s.fontSize ?? 16) } : {}),
});

/** What a body's text node says of its row. */
interface TextNode { text: string; style: RowTextStyle; field: unknown }

function textNodeOf(data: unknown): TextNode {
  const d = data as TextData | null | undefined;
  return { text: typeof d?.text === 'string' ? d.text : '', style: rowStyle(d?.style), field: d?.bodyField };
}

/** The header row `band` was built from, as its texts are now. An empty title has no node, so its face is the
 *  aside's; with neither, the row is padded out to the band's height. */
function headerRowOf(band: HeaderBand, title: TextNode | undefined, aside: TextNode | undefined, measure?: MeasureRowText): Row {
  const face = title ?? aside;
  if (face === undefined) return { kind: 'header', text: '', pad: (band.height - measureRow({ kind: 'header', text: '', pad: 0 }, measure).height) / 2 };
  return { kind: 'header', text: title?.text ?? '', style: face.style, pad: headerPadOf(band), ...(aside === undefined ? {} : { aside: aside.text }) };
}

const sameBand = (a: HeaderBand | undefined, b: HeaderBand): boolean =>
  a !== undefined && a.height === b.height && a.text.y === b.text.y && a.text.height === b.text.height
  && a.aside?.width === b.aside?.width && a.aside?.y === b.aside?.y && a.aside?.height === b.aside?.height;

/** A body's text nodes: each row's by its place, and its header's aside. */
interface BodyTexts { rows: ReadonlyMap<number, string>; aside: string | undefined }

function bodyTextsOf(scene: RelayoutScene, id: string): BodyTexts {
  const rows = new Map<number, string>();
  let aside: string | undefined;
  for (const child of scene.childrenOf(id as never)) {
    const data = scene.get(child as never)?.data as TextData | null | undefined;
    if (data?.bodyAside === true) aside = child;
    else if (typeof data?.bodyRow === 'number') rows.set(data.bodyRow, child);
  }
  return { rows, aside };
}

const textsLocked = (scene: RelayoutScene, id: string, { rows, aside }: BodyTexts): boolean =>
  scene.isLocked !== undefined && [id, ...rows.values(), ...(aside === undefined ? [] : [aside])].some((n) => scene.isLocked!(n as never));

/** Whether a lock on body `id`, or on any of its text, keeps {@link relayoutBodies} from laying it out. False for a
 *  node carrying no `body` record, which is never laid out again. */
export function bodyRelayoutLocked(scene: RelayoutScene, id: string): boolean {
  const trait = (scene.get(id as never)?.data as { diagram?: DiagramNode } | null | undefined)?.diagram;
  return trait?.body !== undefined && textsLocked(scene, id, bodyTextsOf(scene, id));
}

/**
 * Lays each body among `ids` out again from its text rows as they are now:
 * the body grows to what its rows need, never shrinks, and its rows are
 * stacked again inside it. Anything that is not a body carrying a `body`
 * record is left alone. Call inside the batch that changed the text, so it is
 * the same undo entry.
 */
export function relayoutBodies(scene: RelayoutScene, ids: Iterable<string>, measure?: MeasureRowText): void {
  for (const id of new Set(ids)) {
    const node = scene.get(id as never);
    const trait = (node?.data as { diagram?: DiagramNode } | undefined)?.diagram;
    if (node === undefined || trait?.body === undefined || trait.outline === undefined) continue;
    const layout = trait.body;
    const texts = bodyTextsOf(scene, id);
    if (textsLocked(scene, id, texts)) continue;
    const { rows: rowNodes, aside: asideNode } = texts;
    const textAt = (child: string | undefined) => (child === undefined ? undefined : textNodeOf(scene.get(child as never)?.data));
    const dividers = new Map((layout.dividers ?? []).map((d) => [d.index, d]));
    const rooms = new Map((layout.rooms ?? []).map((r) => [r.index, r.room]));
    const rows: Row[] = Array.from({ length: layout.rows }, (_, i): Row => {
      const divider = dividers.get(i);
      if (divider !== undefined) return dividerRow(divider);
      if (i === 0 && trait.header !== undefined) return headerRowOf(trait.header, textAt(rowNodes.get(0)), textAt(asideNode), measure);
      // A row built with no node can't be read back, so it keeps the height it was built at.
      const recorded = layout.heights?.[i];
      if (!rowNodes.has(i) && recorded !== undefined) return { kind: 'slot', height: recorded };
      const { text = '', style, field } = textAt(rowNodes.get(i)) ?? {};
      return textRow(text, style ?? {}, field, rooms.get(i));
    });
    const spec: BodySpec = { outline: trait.outline, rows, padding: layout.padding, gap: layout.gap, verticalAlign: layout.verticalAlign };
    const heights = rowHeights(spec, measure);
    const band = rowNodes.has(0) || asideNode !== undefined ? headerOf(spec, measure) : trait.header;
    const moved = band !== undefined && !sameBand(trait.header, band);
    if (layout.heights === undefined || moved || heights.some((h, i) => h !== layout.heights![i])) {
      const data = node.data as { diagram: DiagramNode };
      scene.update(id as never, { data: { ...data, diagram: { ...trait, body: { ...layout, heights }, ...(band ? { header: band } : {}) } } } as never);
    }
    const pose = node.pose as Rect;
    const grown = growToFit(pose, spec, measure);
    if (grown !== pose) scene.setPose(id as never, grown as never);
    // Rows are stored in the body's own frame.
    const place = (child: string | undefined, box: Rect): void => {
      const at = child === undefined ? undefined : scene.get(child as never)?.pose as Rect | undefined;
      if (at === undefined) return;
      const next = { ...at, x: box.x, y: box.y, width: box.width, height: box.height };
      if (!rectsEqual(at, next)) scene.setPose(child as never, next as never);
    };
    for (const box of layoutBody(spec, { x: 0, y: 0, width: grown.width, height: grown.height }, measure)) {
      place(rowNodes.get(box.index), box);
      if (box.aside !== undefined) place(asideNode, box.aside);
    }
  }
}
