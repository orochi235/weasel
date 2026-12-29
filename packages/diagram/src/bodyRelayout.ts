/**
 * Laying a built body out again once its text changes size. A body whose
 * rows are all text, a header, or dividers records how it stacks them (`DiagramNode.body`),
 * and each text row records its place (`bodyRow`), so the rows can be read
 * back from the scene and handed to the same layout `buildBody` used.
 */
import {
  DEFAULT_BODY_ALIGN, DEFAULT_BODY_GAP, DEFAULT_BODY_PADDING, headerOf, rowHeights, type BodySpec, type MeasureRowText, type Row, type RowTextStyle,
} from './body';
import { bodyRowPose } from './bodyFollower';
import { marginOf, portLabelBox } from './portLabels';
import { portsOf } from './ports';
import { filledMeasure, measureRowText } from './rowMeasure';
import { growToFit } from './bodyFit';
import { recordedLayout, textlessRows } from './recordedLayout';
import { headerPadOf, measureRow } from './bodyMeasure';
import type { BodyDivider, BodyLayout, BodyRoom, DiagramNode, FixedBody, HeaderBand } from './types';
import { rectsEqual, type Rect } from '@weasel-js/geom';

/** The layout record a built body carries, including any textless rows it needs to reconstruct. */
export function bodyLayoutOf(spec: BodySpec, trait: DiagramNode, measure?: MeasureRowText): { body: BodyLayout } | { fixed: FixedBody } {
  const spacing = { padding: spec.padding ?? DEFAULT_BODY_PADDING, gap: spec.gap ?? DEFAULT_BODY_GAP, verticalAlign: spec.verticalAlign ?? DEFAULT_BODY_ALIGN };
  const rooms = roomsOf(spec.rows);
  if (trait.margin !== undefined || !spec.rows.every((r) => r.kind === 'header' || r.kind === 'label' || r.kind === 'field' || r.kind === 'divider')) {
    const rows = spec.rows.flatMap((row, index) => (row.kind === 'ports' || row.kind === 'slot' || row.kind === 'divider' ? [{ index, row }] : []));
    return { fixed: { ...spacing, rows, heights: rowHeights(spec, measure), ...(rooms.length > 0 ? { rooms } : {}) } };
  }
  const dividers = dividersOf(spec.rows);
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

function dividersOf(rows: readonly Row[]): BodyDivider[] {
  return rows.flatMap((r, index) => (r.kind !== 'divider' ? [] : [r.inset === undefined ? { index } : { index, inset: r.inset }]));
}

export type TextData = {
  text?: unknown; bodyRow?: unknown; bodyAside?: unknown; bodyField?: unknown; bodyPort?: unknown;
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

export const rowStyle = (s: TextData['style']): RowTextStyle => ({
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
    else if (typeof data?.text === 'string' && typeof data.bodyRow === 'number') rows.set(data.bodyRow, child);
  }
  return { rows, aside };
}

const layoutOf = (trait: DiagramNode | undefined) => trait?.body ?? (trait?.fixed?.heights === undefined ? undefined : trait.fixed);

/** A shape's face holds if its layout is missing or one of the nodes that must move is locked. */
export function bodyRelayoutLocked(scene: RelayoutScene, id: string): boolean {
  const trait = (scene.get(id as never)?.data as { diagram?: DiagramNode } | null | undefined)?.diagram;
  if (trait?.outline === undefined || trait.cluster !== undefined || 'container' in trait) return false;
  if (layoutOf(trait) === undefined) return true;
  return scene.isLocked?.(id as never) === true || scene.childrenOf(id as never).some((child) => {
    const data = scene.get(child as never)?.data as TextData | undefined;
    return (data?.bodyRow !== undefined || data?.bodyPort !== undefined) && scene.isLocked?.(child as never) === true;
  });
}

function readRows(scene: RelayoutScene, trait: DiagramNode, id: string, measure?: MeasureRowText): Row[] {
  const layout = layoutOf(trait)!;
  const { rows: rowNodes, aside } = bodyTextsOf(scene, id);
  const textAt = (child: string | undefined) => child === undefined ? undefined : textNodeOf(scene.get(child as never)?.data);
  const textless = textlessRows(trait);
  const rooms = new Map((layout.rooms ?? []).map((r) => [r.index, r.room]));
  return Array.from({ length: trait.body?.rows ?? layout.heights!.length }, (_, i): Row => {
    const row = textless.get(i);
    if (row !== undefined) return row;
    if (i === 0 && trait.header !== undefined) return headerRowOf(trait.header, textAt(rowNodes.get(0)), textAt(aside), measure);
    const recorded = layout.heights?.[i];
    const text = textAt(rowNodes.get(i));
    if (text === undefined && recorded !== undefined) return { kind: 'slot', height: recorded };
    return textRow(text?.text ?? '', text?.style ?? {}, text?.field, rooms.get(i));
  });
}

function placeFollowers(scene: RelayoutScene, id: string, trait: DiagramNode, bounds: Rect, measure?: MeasureRowText) {
  const boxes = recordedLayout(trait, bounds);
  const portBoxes: Rect[] = [];
  const ports = trait.margin === undefined ? [] : portsOf({ id, kind: 'group', data: null }, bounds, { read: () => trait });
  const portById = new Map(ports.map((port) => [port.id, port]));
  const sizeOf = filledMeasure({ fontFamily: 'sans-serif', fontSize: 12 }, measure);
  for (const child of scene.childrenOf(id as never)) {
    const node = scene.get(child as never)!;
    const data = node.data as TextData | null;
    const at = node.pose as Rect;
    const port = typeof data?.bodyPort === 'string' ? portById.get(data.bodyPort) : undefined;
    const next = port === undefined ? bodyRowPose(data, at, boxes)
      : { ...at, ...portLabelBox(port, measureRowText(textNodeOf(data).text, rowStyle(data?.style), sizeOf)) };
    if (next === null) continue;
    if (port !== undefined) portBoxes.push(next);
    if (!rectsEqual(at, next)) scene.setPose(child as never, next as never);
  }
  return marginOf(bounds, portBoxes);
}

/** Remeasure and restack built bodies inside the batch that changed their text. */
export function relayoutBodies(scene: RelayoutScene, ids: Iterable<string>, measure?: MeasureRowText): void {
  for (const id of new Set(ids)) {
    const node = scene.get(id as never);
    const trait = (node?.data as { diagram?: DiagramNode } | undefined)?.diagram;
    const layout = layoutOf(trait);
    if (node === undefined || trait?.outline === undefined || layout === undefined || bodyRelayoutLocked(scene, id)) continue;
    const rows = readRows(scene, trait, id, measure);
    const spec: BodySpec = { outline: trait.outline, rows, padding: layout.padding, gap: layout.gap, verticalAlign: layout.verticalAlign };
    const heights = rowHeights(spec, measure);
    const title = bodyTextsOf(scene, id);
    const band = title.rows.has(0) || title.aside !== undefined ? headerOf(spec, measure) : trait.header;
    const next = {
      ...trait, ...(trait.body !== undefined ? { body: { ...trait.body, heights } } : { fixed: { ...trait.fixed!, heights } }),
      ...(band !== undefined ? { header: band } : {}),
    };
    const pose = node.pose as Rect;
    const grown = growToFit(pose, spec, measure);
    if (grown !== pose) scene.setPose(id as never, grown as never);
    const margin = placeFollowers(scene, id, next, { x: 0, y: 0, width: grown.width, height: grown.height }, measure);
    if (margin !== undefined || layout.heights === undefined || (band !== undefined && !sameBand(trait.header, band))
      || heights.some((h, i) => h !== layout.heights![i])) {
      scene.update(id as never, { data: { ...(node.data as object), diagram: { ...next, ...(margin !== undefined ? { margin } : {}) } } } as never);
    }
  }
}
