/**
 * What applying a theme writes: every color the theme owns, on every box,
 * text row, connector, label, and off-page tag, as new node `data`. A color named in the
 * owner's `ownStyle` is the author's, and stays.
 */
import { ownerOf } from '../appearanceOwner';
import { outlineOf, type NodeStyle, type OutlineKind } from '../dataTypes';
import { laneMiddle, regionAxisOf } from '../containers/laneStack';
import { deepEqual } from '@weasel-js/registry';
import { edgeStrokeOf } from '../edgeStroke';
import { roleEdgeStyle, roleStyle, themeLabelFamily, themeLabelStyle, themeRoleStyle } from './resolve';
import { MIN_FONT_SIZE, resizeTextFace } from '../rowStyle';
import type { BandField, DiagramTheme, FontField, LineField, StyleField } from './types';

/** A scene node as {@link themeWrites} reads it. */
export interface ThemedNode {
  id: string;
  parent: string | null;
  data: unknown;
  /** Its box; a lane's orders it in its pool's stack. */
  pose?: unknown;
  dependsOn?: readonly string[] | 'children';
}

/** A scene as {@link themeWrites} reads it. */
export interface ThemedScene {
  get(id: never): ThemedNode | undefined;
  renderOrderNodes(): readonly ThemedNode[];
  childrenOf(id: never): readonly string[];
  laneOrderOf?(pool: string): readonly string[] | undefined;
}

type Trait = Record<string, unknown> & {
  style?: string; ownStyle?: readonly StyleField[]; ownFont?: readonly FontField[]; ownLine?: readonly LineField[];
  ownBand?: readonly BandField[];
  textColor?: string; textSize?: number;
};
type Paint = { paint?: { color?: string } & Record<string, unknown> } & Record<string, unknown>;
type Data = Record<string, unknown> & { diagram?: Trait; fill?: Paint; stroke?: Paint; text?: unknown; style?: Record<string, unknown> };

/** A box's colors and outline, and the ones its author set, and whether the author set its text size.
 *  Its text rows take `style.text`. */
interface Look {
  style: NodeStyle; kind: OutlineKind; own: ReadonlySet<StyleField>; ownBand: ReadonlySet<BandField>; ownLine: ReadonlySet<LineField>; ownSize: boolean; textSize?: number | undefined;
}

const traitOf = (data: unknown): Trait | null => {
  const d = (data as Data | null)?.diagram;
  return d !== null && typeof d === 'object' ? d : null;
};

const ownOf = (trait: Trait): ReadonlySet<StyleField> => new Set(trait.ownStyle ?? []);
const ownsSize = (trait: Trait): boolean => trait.ownFont?.includes('size') === true;
const ownLineOf = (trait: Trait): ReadonlySet<LineField> => new Set(trait.ownLine ?? []);

/** A container's role, as the containers trait (`data.diagram.container`) names it. */
function containerRole(trait: Trait): string | null {
  const c = trait.container as { role?: unknown } | undefined;
  return c !== null && typeof c === 'object' && typeof c.role === 'string' ? c.role : null;
}

/** A lane's place in its pool's stack: by its middle along the pool's axis, as `laneStackLayout` orders them. */
function laneIndex(scene: ThemedScene, node: ThemedNode): number {
  if (node.parent === null) return 0;
  const order = scene.laneOrderOf?.(node.parent);
  if (order !== undefined) return Math.max(0, order.indexOf(node.id));
  const pool = scene.get(node.parent as never);
  const axis = (pool === undefined ? undefined : regionAxisOf(pool)) ?? 'y';
  const mid = (id: string) => laneMiddle(axis, (scene.get(id as never)?.pose ?? {}) as Parameters<typeof laneMiddle>[1]);
  const lanes = scene.childrenOf(node.parent as never).filter((id) => {
    const t = traitOf(scene.get(id as never)?.data);
    return t !== null && containerRole(t) === 'lane';
  }).sort((a, b) => mid(a) - mid(b));
  return Math.max(0, lanes.indexOf(node.id));
}

/** The look a box takes from `theme`: a body its role's, a cluster the theme's
 *  container, a container or pool its role's, else the theme's container or lane header, a lane the lane bodies in turn. `null` for no box. */
function boxLook(scene: ThemedScene, node: ThemedNode, theme: DiagramTheme): Look | null {
  const trait = traitOf(node.data);
  if (trait === null || 'from' in trait || 'label' in trait || 'anchor' in trait || 'mark' in trait) return null;
  const marks = { own: ownOf(trait), ownBand: new Set(trait.ownBand ?? []), ownLine: ownLineOf(trait), ownSize: ownsSize(trait), textSize: trait.textSize };
  const role = containerRole(trait);
  if (role === 'pool') return { style: themeRoleStyle(theme, trait.style) ?? theme.lane.header, kind: 'region', ...marks };
  if (role === 'lane') {
    const bodies = theme.lane.bodies;
    return { style: bodies[laneIndex(scene, node) % bodies.length] ?? theme.container, kind: 'lane', ...marks };
  }
  if (role !== null) return { style: themeRoleStyle(theme, trait.style) ?? theme.container, kind: 'region', ...marks };
  if ('cluster' in trait) return { style: theme.container, kind: 'cluster', ...marks };
  return { style: roleStyle(theme, trait.style), kind: 'body', ...marks };
}

const recolored = (paint: Paint | undefined, color: string): Paint | undefined =>
  paint?.paint?.color === color ? undefined : { ...paint, paint: { ...paint?.paint, color } };

const sameDash = (a: unknown, b: unknown): boolean =>
  (Array.isArray(a) && a.length > 0 ? a.join() : '') === (Array.isArray(b) && b.length > 0 ? b.join() : '');

/** `stroke` in `color` (unless `undefined`) and in `line`'s width and dash where the author has not
 *  set them, or `undefined` when nothing changes. */
function restroked(stroke: Paint, color: string | undefined, line: { width: unknown; dash?: readonly number[] }, own: ReadonlySet<LineField>): Paint | undefined {
  const next: Paint = { ...stroke };
  if (color !== undefined) next.paint = { ...stroke.paint, color };
  if (!own.has('width')) next.width = line.width;
  if (!own.has('dash')) {
    if (line.dash !== undefined && line.dash.length > 0) next.dash = [...line.dash];
    else delete next.dash;
  }
  const same = next.paint?.color === stroke.paint?.color && deepEqual(next.width, stroke.width) && sameDash(next.dash, stroke.dash);
  return same ? undefined : next;
}

/** `data` with its fill, stroke and outline as `look` draws them where the author has not set them,
 *  or `null` when nothing changes. A lane draws no fill, so one it holds is dropped. */
function paintBox(data: Data, look: Look): Data | null {
  if (look.kind === 'lane' && data.fill !== undefined && !look.own.has('fill')) {
    const { fill: _, ...unfilled } = data;
    return paintBox(unfilled, look) ?? unfilled;
  }
  const fill = look.kind === 'lane' || look.own.has('fill') ? undefined : recolored(data.fill, look.style.fill);
  const stroke = data.stroke === undefined ? undefined
    : restroked(data.stroke, look.own.has('stroke') ? undefined : look.style.stroke, outlineOf(look.style, look.kind), look.ownLine);
  const band = paintBand(data, look);
  if (fill === undefined && stroke === undefined && band === undefined) return null;
  const { headerFill, ...rest } = data;
  const nextBand = band === undefined ? headerFill : band;
  return { ...rest, ...(fill ? { fill } : {}), ...(stroke ? { stroke } : {}), ...(nextBand != null ? { headerFill: nextBand } : {}) };
}

const isHeaderRow = (data: Data, owner: ThemedNode): boolean =>
  data.bodyRow === 0 && traitOf(owner.data)?.header !== undefined;

/** Whether a header's text is drawn in its box's fill: unless the author set its color (`ownBand`) or the box's
 *  style names one. */
export const headerFollowsFill = (ownBand: readonly BandField[], style: NodeStyle): boolean =>
  !ownBand.includes('headerText') && style.headerText === undefined;

/** The color a box's text row takes, or `undefined` to leave it: a header row's is drawn against
 *  its band, in the box's fill, the author's or the theme's, unless the theme names one; a `text` color never reaches it. */
function rowColor(data: Data, owner: ThemedNode, look: Look): string | undefined {
  if (!isHeaderRow(data, owner)) return look.own.has('text') ? traitOf(owner.data)?.textColor : look.style.text;
  if (!headerFollowsFill([...look.ownBand], look.style)) return look.ownBand.has('headerText') ? undefined : look.style.headerText;
  if (!look.own.has('fill')) return look.style.fill;
  const own = (owner.data as Data).fill?.paint?.color;
  return typeof own === 'string' ? own : undefined;
}

/** `data`'s header band in `look`'s, `null` to drop a band color so the band follows the stroke,
 *  or `undefined` when nothing changes. */
function paintBand(data: Data, look: Look): Paint | null | undefined {
  if (look.ownBand.has('header')) return undefined;
  const want = look.style.header;
  if (want === undefined || traitOf(data)?.header === undefined) return data.headerFill === undefined ? undefined : null;
  return recolored(data.headerFill as Paint | undefined, want);
}

/** The key on a text row's `data` holding the size a theme step took it to below 1, where it is
 *  drawn at 1, so the step back lands where it started. */
export const UNCLAMPED_FONT_SIZE = 'unclampedFontSize';

/** The key on a text node's `data` holding the theme size its own was last set against
 *  (`DiagramSceneData.themeFontSize`). A text skipped while locked keeps the old one, and so catches up later. */
export const THEME_FONT_SIZE = 'themeFontSize';

/** A theme change as text sees it: the size the new theme sets, and the one text recording none was set against. */
interface ThemeSize { to: number; from: number }

const sizeFrom = (size: ThemeSize | undefined, saved: number | undefined): ThemeSize | undefined =>
  size === undefined || saved === undefined ? size : { to: size.to, from: saved };

/** `data`'s text recolored to `color` (unless `undefined`), set in `family`, and its size moved by
 *  the step to `theme.to`, or `null` when nothing changes. Text whose size is its author's (`ownSize`) keeps it,
 *  and records the new theme size all the same. A size the step takes below 1 is drawn at 1 and kept as
 *  {@link UNCLAMPED_FONT_SIZE}, and the next step moves from it. */
function paintText(data: Data, color: string | undefined, family: string | undefined, theme: ThemeSize | undefined, ownSize = false, textSize?: number): Data | null {
  const fill = color === undefined ? undefined : recolored(data.fill, color);
  const size = data.style?.fontSize;
  const owed = data[UNCLAMPED_FONT_SIZE];
  const against = data[THEME_FONT_SIZE];
  const step = theme === undefined || ownSize ? 0 : theme.to - (typeof against === 'number' ? against : theme.from);
  const restamped = theme !== undefined && typeof size === 'number' && against !== theme.to ? { [THEME_FONT_SIZE]: theme.to } : undefined;
  const own = theme !== undefined && ownSize ? textSize : undefined;
  const want = own !== undefined && (size !== own || owed !== undefined) ? own
    : step !== 0 && typeof size === 'number' ? (typeof owed === 'number' ? owed : size) + step : undefined;
  const resized = want !== undefined && data.style !== undefined ? resizeTextFace(data.style, own ?? Math.max(MIN_FONT_SIZE, want)) : undefined;
  const familyChanged = family !== undefined && data.style?.fontFamily !== family
    && !(Array.isArray(data.ownFont) && data.ownFont.includes('family'));
  const face = data.style !== undefined && (familyChanged || resized !== undefined)
    ? { ...(resized ?? data.style), ...(familyChanged ? { fontFamily: family } : {}) } : undefined;
  if (fill === undefined && face === undefined && restamped === undefined) return null;
  const { [UNCLAMPED_FONT_SIZE]: _, ...rest } = data;
  const keep = want === undefined ? (owed !== undefined ? { [UNCLAMPED_FONT_SIZE]: owed } : {}) : own === undefined && want < MIN_FONT_SIZE ? { [UNCLAMPED_FONT_SIZE]: want } : {};
  return { ...rest, ...keep, ...restamped, ...(fill ? { fill } : {}), ...(face ? { style: face } : {}) };
}

/** An off-page tag's `data` in `theme`'s label color and face, on its page color, its size moved
 *  as an edge label's is, or `null`. */
function paintTag(data: Data, theme: DiagramTheme, size: ThemeSize | undefined): Data | null {
  const text = paintText(data, theme.label.fill, themeLabelFamily(theme), size);
  const background = recolored(data.background as Paint | undefined, theme.page);
  if (text === null && background === undefined) return null;
  return { ...(text ?? data), ...(background ? { background } : {}) };
}

/** The width and dash `theme` draws a shape's outline or a connector's line in, for `role`. */
export function themeLine(theme: DiagramTheme, kind: 'shape' | 'connector', role?: string): { width: unknown; dash?: readonly number[] } {
  if (kind === 'shape') return outlineOf(roleStyle(theme, role), 'body');
  const { width, dash } = edgeStrokeOf(roleEdgeStyle(theme, role));
  return { width, ...(dash ? { dash } : {}) };
}

interface ThemeBaseline {
  size: number;
  labelSize: number;
  ends?: Paint;
}

export function themeBaselineOf(node: ThemedNode, theme: DiagramTheme): ThemeBaseline {
  const trait = traitOf(node.data);
  const ends = trait !== null && 'from' in trait && 'to' in trait ? edgeEndsOf(theme, trait.style) : undefined;
  return { size: theme.font.size, labelSize: themeLabelStyle(theme).fontSize, ...(ends ? { ends } : {}) };
}

export type DeferredThemeWrites = ReadonlyMap<string, ThemeBaseline>;

/** The end markers and trim `theme` draws a connector in `role` with. */
function edgeEndsOf(theme: DiagramTheme, role: string | undefined): Paint {
  const { markerStart, markerEnd, trim } = edgeStrokeOf(roleEdgeStyle(theme, role));
  return { ...(markerStart !== undefined ? { markerStart } : {}), ...(markerEnd !== undefined ? { markerEnd } : {}), ...(trim !== undefined ? { trim } : {}) };
}

/**
 * `stroke` with each end marker and its trim moved from what `was` draws to what `now` does. One in
 * `own` stays, and so does one that differs from `was`'s, for documents saved without ownership.
 */
function reEnded(stroke: Paint, was: Paint, now: Paint, own: ReadonlySet<LineField>): Paint {
  const take = (field: 'markerStart' | 'markerEnd' | 'trim') =>
    (!own.has(field) && deepEqual(stroke[field], was[field]) ? now[field] : stroke[field]);
  const { markerStart: _, markerEnd: __, trim: ___, ...rest } = stroke;
  const markerStart = take('markerStart');
  const markerEnd = take('markerEnd');
  const trim = take('trim');
  return {
    ...rest, ...(markerStart !== undefined ? { markerStart } : {}), ...(markerEnd !== undefined ? { markerEnd } : {}),
    ...(trim !== undefined ? { trim } : {}),
  };
}

/** A connector's `stroke` under `theme`: its color, width, and dash, and, given the theme `from` it was
 *  drawn in, its ends; `undefined` where nothing changes. */
function connectorStroke(stroke: Paint, trait: Trait, theme: DiagramTheme, previousEnds: Paint | undefined): Paint | undefined {
  const look = edgeLook(trait, theme);
  const lined = restroked(stroke, look.own.has('stroke') ? undefined : look.stroke, look.line, look.ownLine) ?? stroke;
  const next = previousEnds === undefined ? lined : reEnded(lined, previousEnds, edgeEndsOf(theme, trait.style), look.ownLine);
  return deepEqual(next, stroke) ? undefined : next;
}

/** A connector's own colors and line, and its label's color, under `theme`. */
function edgeLook(trait: Trait, theme: DiagramTheme) {
  const style = roleEdgeStyle(theme, trait.style);
  return {
    stroke: style.stroke, label: style.label ?? style.stroke, line: themeLine(theme, 'connector', trait.style),
    own: ownOf(trait), ownLine: ownLineOf(trait), ownSize: ownsSize(trait),
  };
}

type MarkField = 'stroke' | 'text';

/** The color of `owner`'s that `node`, one of its marks, draws in; `undefined` for a node that is not a mark. */
export function markField(node: Pick<ThemedNode, 'id'>, data: Data, owner: string): MarkField | undefined {
  const trait = traitOf(data);
  if (trait === null || 'seq' in trait || 'sequence' in trait) return undefined;
  if ('mark' in trait) return 'stroke';
  return 'anchor' in trait && (trait.ownStyle !== undefined || node.id.startsWith(`${owner}/mark:`)) ? 'text' : undefined;
}

function inheritedMarkColor(data: Data, field: MarkField, oldColor: string | undefined, nextColor: string | undefined): string | undefined {
  const paint = field === 'stroke' ? data.stroke : data.fill;
  if (paint === undefined) return undefined;
  const owned = traitOf(data)?.ownStyle;
  const inherited = owned !== undefined ? !owned.includes(field)
    : field === 'stroke' && data.bodyRow !== undefined
      ? true : (field === 'text' || data.fill === undefined) && oldColor !== undefined && paint.paint?.color === oldColor;
  return inherited ? nextColor : undefined;
}

export function ownerTextColor(node: ThemedNode, theme: DiagramTheme): string {
  const trait = traitOf(node.data);
  return trait?.textColor ?? roleStyle(theme, trait?.style).text;
}

export function markColorWrites(
  scene: ThemedScene, owners: ReadonlySet<string>, field: MarkField, color: string, theme: DiagramTheme,
): Map<string, unknown> {
  const writes = new Map<string, unknown>();
  for (const node of scene.renderOrderNodes()) {
    const owner = ownerOf(node);
    const data = node.data as Data | null;
    if (owner === null || !owners.has(owner) || !data || markField(node, data, owner) !== field) continue;
    const source = scene.get(owner as never)!;
    const oldColor = field === 'stroke' ? (source.data as Data).stroke?.paint?.color : ownerTextColor(source, theme);
    const next = inheritedMarkColor(data, field, oldColor, color);
    if (next === undefined) continue;
    const paint = recolored(field === 'stroke' ? data.stroke : data.fill, next);
    if (paint !== undefined) writes.set(node.id, field === 'stroke' ? { ...data, stroke: paint } : { ...data, fill: paint });
  }
  return writes;
}

interface WriteContext {
  deferred?: DeferredThemeWrites;
  previousMarkText?: ReadonlyMap<string, string>;
}

/**
 * The new `data` for every node `theme` recolors: shapes, their text rows,
 * clusters and containers and their titles, connectors and their labels. Given
 * `ids`, only those boxes and connectors, and the text that belongs to them, less
 * their off-page tags, which take nothing from a role.
 * Given `from`, the theme the scene was in, text moves by the step to `theme`'s
 * size from the one it records it was set against, else from `from`'s, except where its owner's author set the size or it titles a container, pool, or lane, and a
 * connector's end markers and trim move to the theme's where its author set none and they are
 * still `from`'s. A node already as the theme draws it is left out.
 */
export function themeWrites(scene: ThemedScene, theme: DiagramTheme, ids?: ReadonlySet<string>, from?: DiagramTheme): Map<string, unknown> {
  return themeWritesGiven({}, scene, theme, ids, from);
}

/** {@link themeWrites}, given what its caller knows of the scene from before. */
export function themeWritesGiven(context: WriteContext, scene: ThemedScene, theme: DiagramTheme, ids?: ReadonlySet<string>, from?: DiagramTheme): Map<string, unknown> {
  const out = new Map<string, unknown>();
  const size = from && { to: theme.font.size, from: from.font.size };
  const labelSize = from && { to: themeLabelStyle(theme).fontSize, from: themeLabelStyle(from).fontSize };
  const looks = new Map<string, Look | null>();
  const lookOf = (id: string): Look | null => {
    if (!looks.has(id)) {
      const node = scene.get(id as never);
      looks.set(id, node === undefined ? null : boxLook(scene, node, theme));
    }
    return looks.get(id)!;
  };
  const write = (id: string, next: Data | null) => { if (next !== null) out.set(id, next); };
  for (const node of scene.renderOrderNodes()) {
    const data = node.data as Data | null;
    if (data === null || typeof data !== 'object') continue;
    const trait = traitOf(data);
    const previous = context.deferred?.get(node.id);
    // A sequence draws its parts from its data and the theme, and `applyDiagramTheme` draws them again.
    if (trait !== null && ('seq' in trait || 'sequence' in trait)) continue;
    if (trait !== null && 'from' in trait && 'to' in trait) {
      if (ids !== undefined && !ids.has(node.id)) continue;
      const stroke = data.stroke === undefined ? undefined : connectorStroke(data.stroke, trait, theme, previous?.ends ?? (from && edgeEndsOf(from, trait.style)));
      if (stroke !== undefined) out.set(node.id, { ...data, stroke });
      continue;
    }
    if (trait !== null && 'label' in trait) {
      const edgeId = ownerOf(node);
      const edgeTrait = edgeId === null ? null : traitOf(scene.get(edgeId as never)?.data);
      if (edgeId === null || edgeTrait === null || (ids !== undefined && !ids.has(edgeId))) continue;
      const look = edgeLook(edgeTrait, theme);
      write(node.id, paintText(data, look.own.has('text') ? edgeTrait.textColor : look.label, ids === undefined ? themeLabelFamily(theme) : undefined, sizeFrom(labelSize, previous?.labelSize), look.ownSize, edgeTrait.textSize));
      continue;
    }
    if (trait !== null && 'offPageTag' in trait) {
      if (ids === undefined) write(node.id, paintTag(data, theme, sizeFrom(labelSize, previous?.labelSize)));
      continue;
    }
    const look = lookOf(node.id);
    if (look !== null) {
      if (ids === undefined || ids.has(node.id)) write(node.id, paintBox(data, look));
      continue;
    }
    // A text row, a port label, or a cluster's title: colored as the box it belongs to.
    const owner = ownerOf(node);
    const ownerLook = owner === null ? null : lookOf(owner);
    if (owner === null || ownerLook === null || (ids !== undefined && !ids.has(owner))) continue;
    // A region's header has a fixed depth, so its title is built at one size in every theme.
    const sized = ownerLook.kind === 'region' || ownerLook.kind === 'lane' ? undefined : sizeFrom(size, previous?.size);
    const ownerNode = scene.get(owner as never)!;
    const mark = markField(node, data, owner);
    if (mark === 'stroke') {
      const old = (ownerNode.data as Data).stroke?.paint?.color;
      const color = inheritedMarkColor(data, mark, old, ownerLook.own.has('stroke') ? old : ownerLook.style.stroke);
      const stroke = color === undefined ? undefined : recolored(data.stroke, color);
      if (stroke !== undefined) write(node.id, { ...data, stroke });
      continue;
    }
    if (typeof data.text !== 'string') continue;
    const pool = ownerLook.kind === 'lane' ? ownerNode.parent : null;
    const restacking = pool !== null && scene.laneOrderOf?.(pool) !== undefined;
    const family = ids !== undefined || restacking ? undefined : theme.font.family;
    const row = rowColor(data, ownerNode, ownerLook);
    const color = mark === 'text'
      ? inheritedMarkColor(data, mark, context.previousMarkText?.get(owner) ?? ownerTextColor(ownerNode, from ?? theme), row)
      : row;
    write(node.id, paintText(data, color, family, sized, ownerLook.ownSize, ownerLook.textSize));
  }
  return out;
}
