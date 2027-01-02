/**
 * The edits a theme makes to a scene, each one undo entry: applying a theme,
 * naming a shape's or connector's role, and setting a color by hand.
 */
import type { AnyScene } from '@weasel-js/core';
import { deepEqual } from '@weasel-js/registry';
import { appearanceLocked } from '../appearanceOwner';
import type { MeasureRowText } from '../body';
import { resizeTextFace } from '../rowStyle';
import { bodyRelayoutLocked, relayoutBodies, type RelayoutScene } from '../bodyRelayout';
import { clusterHeadings, headingLocked, reflowHeadings } from '../clusterHeading';
import { fitConnectorText } from '../labels/fit';
import { diagramLabelOf } from '../labelTrait';
import { redrawSequences } from '../sequence/commit';
import { diagramThemeOf, roleStyle, themeDocValue, themeLabelStyle } from './resolve';
import { THEME_FONT_SIZE, UNCLAMPED_FONT_SIZE, headerFollowsFill, markColorWrites, markField, ownerTextColor, themeBaselineOf, themeLine, themeWritesGiven, type ThemedScene, type ThemedNode } from './themeWrites';
import { diagramThemeErrors } from './themeFile';
import { DIAGRAM_THEME_KEY, type BandField, type DiagramTheme, type FontField, type StyleField } from './types';

type Paint = { paint?: Record<string, unknown> } & Record<string, unknown>;
type Data = Record<string, unknown> & { diagram?: Record<string, unknown>; fill?: Paint; stroke?: Paint };

/** What a styleable node says about its style: a shape or a connector, the role it names, and the
 *  colors its author set by hand. */
export interface DiagramStyleState {
  kind: 'shape' | 'connector';
  role?: string;
  own: readonly StyleField[];
  /** The parts of its text face the author set: a theme's size change leaves those. */
  ownFont: readonly FontField[];
}

/** The style state of a shape (a body) or a connector, or `null` for anything else — a text row,
 *  a label, a cluster, a container, a sequence or one of its parts, which it draws from its data. */
export function diagramStyleOf(node: { data: unknown }): DiagramStyleState | null {
  const trait = (node.data as Data | null)?.diagram;
  if (trait === null || typeof trait !== 'object' || 'seq' in trait || 'sequence' in trait) return null;
  const kind = 'from' in trait && 'to' in trait ? 'connector' : 'outline' in trait && !('cluster' in trait) && !('container' in trait) ? 'shape' : null;
  if (kind === null) return null;
  const role = trait.style as string | undefined;
  return {
    kind, ...(role !== undefined ? { role } : {}),
    own: (trait.ownStyle as readonly StyleField[] | undefined) ?? [],
    ownFont: (trait.ownFont as readonly FontField[] | undefined) ?? [],
  };
}

type Face = { fontFamily?: unknown; fontSize?: unknown; fontWeight?: unknown; fontStyle?: unknown; letterSpacing?: unknown };
type Faced = { style?: Face } | undefined;

/** Whether `a` and `b` set their text in faces that measure differently. */
function faceChanged(a: Faced, b: Faced): boolean {
  const [x, y] = [a?.style, b?.style];
  return x?.fontFamily !== y?.fontFamily || x?.fontSize !== y?.fontSize || x?.fontWeight !== y?.fontWeight
    || x?.fontStyle !== y?.fontStyle || x?.letterSpacing !== y?.letterSpacing;
}

/** `data` in the face `was` holds, taking only its color, or `null` when that is the same too. */
function inOldFace(was: Data, data: Data): Data | null {
  return data.fill === undefined || deepEqual(was.fill, data.fill) ? null : { ...was, fill: data.fill };
}

/** Writes each node's new data, then lays out again every body whose text changed face: its size,
 *  its family, or anything else it measures by; and sizes each label and off-page tag whose own did. A locked node keeps its look, as it keeps its place
 *  through a layout; and where a lock keeps a body from being laid out, all of its text keeps its face. */
function writeAll(
  scene: AnyScene, writes: ReadonlyMap<string, unknown>, measure?: MeasureRowText,
  settled?: (node: ThemedNode, deferred: boolean) => void,
): void {
  const bodies: string[] = [];
  const refaced: string[] = [];
  const held = new Map<string, boolean>();
  const headings = clusterHeadings(scene);
  const headingOwners = new Map<string, string>([...headings].flatMap(([owner, lines]) => lines.map((line) => [line.id, owner] as const)));
  const resizedHeadings = new Set<string>();
  const heldBody = (id: string): boolean => {
    if (!held.has(id)) held.set(id, bodyRelayoutLocked(scene as unknown as RelayoutScene, id));
    return held.get(id)!;
  };
  for (const [id, data] of writes) {
    const node = scene.get(id as never)!;
    if (appearanceLocked(scene, node)) {
      settled?.(node, true);
      continue;
    }
    if (faceChanged(node.data as Faced, data as Faced)) {
      const cluster = headingOwners.get(id);
      if ((node.parent !== null && heldBody(node.parent)) || (cluster !== undefined && headingLocked(scene, cluster, headings.get(cluster)!))) {
        const colored = inOldFace(node.data as Data, data as Data);
        if (colored !== null) scene.update(id as never, { data: colored });
        settled?.(node, true);
        continue;
      }
      if (cluster !== undefined) resizedHeadings.add(cluster);
      refaced.push(id);
      if (node.parent !== null) bodies.push(node.parent);
    }
    scene.update(id as never, { data });
    settled?.(node, false);
  }
  relayoutBodies(scene as unknown as RelayoutScene, bodies, measure);
  fitConnectorText(scene, refaced, measure);
  reflowHeadings(scene, headings, resizedHeadings, measure);
}

const DEFERRED_THEME_KEY = 'diagram:deferredTheme';

function writeTheme(scene: AnyScene, theme: DiagramTheme, from: DiagramTheme, measure?: MeasureRowText): void {
  type Entry = readonly [string, ReturnType<typeof themeBaselineOf>];
  const saved = scene.doc.get<readonly Entry[]>(DEFERRED_THEME_KEY);
  const previous = Array.isArray(saved) ? saved : [];
  const deferred = new Map<string, ReturnType<typeof themeBaselineOf>>(previous);
  for (const id of deferred.keys()) if (scene.get(id as never) === undefined) deferred.delete(id);
  const themed = scene as unknown as ThemedScene;
  writeAll(scene, themeWritesGiven({ deferred }, themed, theme, undefined, from), measure, (node, held) => {
    if (!held) deferred.delete(node.id);
    else if (!deferred.has(node.id)) deferred.set(node.id, themeBaselineOf(node, from));
  });
  const next = [...deferred];
  if (!deepEqual(next, previous)) scene.doc.set(DEFERRED_THEME_KEY, next.length > 0 ? next : undefined);
}

/** Options for {@link applyDiagramTheme}. */
export interface ApplyDiagramThemeOptions {
  /** Fold this apply into the undo entry before it when that one was made under the same key, so a
   *  run of applies, such as a theme color dragged, undoes as one. See `scene.batch`. */
  coalesceKey?: string;
  /** The theme the scene is in now, whose font size text recording none moves from. Default the scene's own
   *  `diagram:theme`; a host that draws a scene naming none in another theme passes that. */
  from?: DiagramTheme;
  /** Measures text, for laying out again a body, and sizing a label or off-page tag, whose text changed size. Default an estimate. */
  measure?: MeasureRowText;
}

/** Recolors the whole scene in `theme` and saves it as the `diagram:theme` document value, as one
 *  undo entry. Colors the author set by hand stay. */
export function applyDiagramTheme(
  scene: AnyScene, theme: DiagramTheme, label = `Theme: ${theme.name}`, opts: ApplyDiagramThemeOptions = {},
): void {
  const errors = diagramThemeErrors(theme);
  if (errors.length > 0) throw new RangeError(errors.join('; '));
  const from = opts.from ?? diagramThemeOf(scene);
  scene.batch(label, () => {
    writeTheme(scene, theme, from, opts.measure);
    scene.doc.set(DIAGRAM_THEME_KEY, themeDocValue(theme));
    redrawSequences(scene, { theme, ...(opts.measure ? { measure: opts.measure } : {}) });
  }, opts.coalesceKey !== undefined ? { coalesceKey: opts.coalesceKey } : {});
}

/** Options for {@link setDiagramStyle} and {@link setDiagramColor}. */
export interface DiagramStyleEditOptions {
  /** The theme to color by. Default the scene's own `diagram:theme`. */
  theme?: DiagramTheme;
  label?: string;
}

const withTrait = (data: Data, trait: Record<string, unknown>): Data => ({ ...data, diagram: trait });

/** The state of the shape or connector `id`, or `null` when it is not one or is locked: an edit by
 *  hand leaves a locked node as a theme does. */
function editableStyleOf(scene: AnyScene, id: string): DiagramStyleState | null {
  const node = scene.get(id as never);
  return node === undefined || scene.isLocked(id as never) ? null : diagramStyleOf(node);
}

/**
 * Names `role` on every shape and connector among `ids` and recolors them in
 * it, as one undo entry. Choosing a role hands back any color the author had
 * set, so the role shows. A locked one, or locked text of one, is left as it is.
 */
export function setDiagramStyle(scene: AnyScene, ids: readonly string[], role: string, opts: DiagramStyleEditOptions = {}): void {
  const theme = opts.theme ?? diagramThemeOf(scene);
  const styled = ids.filter((id) => editableStyleOf(scene, id) !== null);
  if (styled.length === 0) return;
  const previousMarkText = new Map(styled.map((id) => [id, ownerTextColor(scene.get(id as never)!, theme)]));
  scene.batch(opts.label ?? 'Set style', () => {
    for (const id of styled) {
      const data = scene.get(id as never)!.data as Data;
      const { ownStyle: _, ownBand: __, textColor: ___, ...trait } = data.diagram!;
      scene.update(id as never, { data: withTrait(data, { ...trait, style: role }) });
    }
    writeAll(scene, themeWritesGiven({ previousMarkText }, scene as unknown as ThemedScene, theme, new Set(styled)));
  });
}

const painted = (paint: Paint | undefined, color: string): Paint => ({ ...paint, paint: { ...paint?.paint, color } });
const strokeIn = ({ width, dash }: ReturnType<typeof themeLine>, color: string): Paint =>
  ({ paint: { color }, width, ...(dash ? { dash: [...dash] } : {}) });

/** The text nodes a shape's or connector's `text` color reaches: a shape's rows, a connector's labels.
 *  A shape's text marks are its children too, and are left to {@link markColorWrites}. */
function textNodesOf(scene: AnyScene, id: string, kind: DiagramStyleState['kind']): string[] {
  if (kind === 'shape') {
    return scene.childrenOf(id as never).filter((c) => {
      const data = scene.get(c)?.data as Data | null | undefined;
      return typeof data?.text === 'string' && markField({ id: c }, data, id) === undefined;
    });
  }
  return scene.renderOrderNodes().filter((n) => {
    const deps = n.dependsOn;
    return Array.isArray(deps) && deps.length === 1 && deps[0] === id && diagramLabelOf(n) !== null;
  }).map((n) => n.id);
}

/**
 * Whether a text `edit` on the shape or connector `id` has something to act on: a connector needs a label for
 * either, and a shape needs text to size. A shape with no text still takes a text color, which it holds for its
 * rows to come. `false` when `id` is not a shape or connector.
 */
export function diagramTextEditable(scene: AnyScene, id: string, edit: 'color' | 'size'): boolean {
  const node = scene.get(id as never);
  const state = node === undefined ? null : diagramStyleOf(node);
  if (state === null) return false;
  return (edit === 'color' && state.kind === 'shape') || textNodesOf(scene, id, state.kind).length > 0;
}

/** The text nodes a `field` color set on `id` reaches: a header row takes the box's fill where
 *  {@link headerFollowsFill}, the other rows and a connector's labels its text
 *  color, and a stroke reaches none. */
function colorTextNodesOf(scene: AnyScene, id: string, state: DiagramStyleState, field: StyleField, theme: DiagramTheme): string[] {
  if (field === 'stroke') return [];
  const trait = (scene.get(id as never)!.data as Data).diagram;
  if (field === 'fill' && !headerFollowsFill((trait?.ownBand as readonly BandField[] | undefined) ?? [], roleStyle(theme, state.role))) return [];
  const header = trait?.header !== undefined;
  return textNodesOf(scene, id, state.kind).filter((t) => (header && (scene.get(t as never)!.data as Data).bodyRow === 0) === (field === 'fill'));
}

/**
 * The shape or connector's fill, stroke, or text color. For text, reads the owner's authored value
 * when recorded, otherwise the first text reached by {@link setDiagramColor}.
 */
export function diagramColorOf(scene: AnyScene, id: string, field: StyleField): string | undefined {
  const node = scene.get(id as never);
  const state = node === undefined ? null : diagramStyleOf(node);
  if (state === null) return undefined;
  const paint = field === 'text'
    ? colorTextNodesOf(scene, id, state, 'text', diagramThemeOf(scene)).map((t) => (scene.get(t as never)!.data as Data).fill)[0]
    : (node!.data as Data)[field];
  const held = field === 'text' ? (node!.data as Data).diagram?.textColor : undefined;
  const color = held ?? paint?.paint?.color;
  return typeof color === 'string' ? color : undefined;
}

/** The size the first text of the shape or connector `id` is set at, among the text
 *  {@link setDiagramFontSize} sets. `undefined` when `id` is not one, or its text names no size. */
export function diagramFontSizeOf(scene: AnyScene, id: string): number | undefined {
  const node = scene.get(id as never);
  const state = node === undefined ? null : diagramStyleOf(node);
  if (state === null) return undefined;
  const first = textNodesOf(scene, id, state.kind)[0];
  const size = first === undefined ? undefined : (scene.get(first as never)!.data as { style?: { fontSize?: unknown } }).style?.fontSize;
  return typeof size === 'number' ? size : undefined;
}

/**
 * Sets `field` to `color` on every shape and connector among `ids` — `text`
 * reaching a shape's rows and a connector's label — and records it in their
 * `ownStyle`, so a theme change leaves it. A fill reaches a header row's text unless its author
 * set that color or the theme names the role a `headerText`, as a shape built with that fill is drawn. A stroke set on one drawn with none
 * takes its role's width and dash. One undo entry. A connector has no
 * fill, and ignores one; nor does a connector with no label take a text color, having no text to hold it
 * (see {@link diagramTextEditable}). A locked one, or locked text of one, is left as it is.
 */
export function setDiagramColor(scene: AnyScene, ids: readonly string[], field: StyleField, color: string, opts: DiagramStyleEditOptions = {}): void {
  const theme = opts.theme ?? diagramThemeOf(scene);
  scene.batch(opts.label ?? `Set ${field} color`, () => {
    const owners = new Set(ids.filter((id) => editableStyleOf(scene, id)?.kind === 'shape'));
    const marks = field === 'fill' || owners.size === 0 ? undefined
      : markColorWrites(scene as unknown as ThemedScene, owners, field, color, theme);
    for (const id of ids) {
      const state = editableStyleOf(scene, id);
      if (state === null || (state.kind === 'connector' && field === 'fill')) continue;
      if (field === 'text' && !diagramTextEditable(scene, id, 'color')) continue;
      const data = scene.get(id as never)!.data as Data;
      const own = state.own.includes(field) ? state.own : [...state.own, field];
      const reached = colorTextNodesOf(scene, id, state, field, theme);
      const held = field === 'text' ? { textColor: color } : {};
      const next = withTrait(data, { ...data.diagram, ownStyle: own, ...held });
      if (field === 'stroke' && data.stroke === undefined) next.stroke = strokeIn(themeLine(theme, state.kind, state.role), color);
      else if (field !== 'text') next[field] = painted(data[field], color);
      scene.update(id as never, { data: next });
      for (const t of reached) {
        if (scene.isLocked(t as never)) continue;
        const text = scene.get(t as never)!.data as Data;
        scene.update(t as never, { data: { ...text, fill: painted(text.fill, color) } });
      }
    }
    for (const [id, data] of marks ?? []) {
      if (!appearanceLocked(scene, scene.get(id as never)!)) scene.update(id as never, { data });
    }
  });
}

/**
 * Sets the text of every shape and connector among `ids` — a shape's rows, a
 * connector's label — to `size`, and records it in their `ownFont`, so a
 * theme's size change leaves it. One undo entry. One with no text to size is left as it is (see
 * {@link diagramTextEditable}), and so is a locked one, or locked text of one, and a
 * shape that a locked row keeps from being laid out again.
 * Throws a `RangeError` on a size that is not a finite number above 0, as a theme's font size must be.
 */
export function setDiagramFontSize(
  scene: AnyScene, ids: readonly string[], size: number, opts: Pick<DiagramStyleEditOptions, 'label'> & { measure?: MeasureRowText } = {},
): void {
  if (!Number.isFinite(size) || !(size > 0)) throw new RangeError(`setDiagramFontSize: ${size} is not a text size`);
  scene.batch(opts.label ?? 'Set text size', () => {
    const writes = new Map<string, unknown>();
    const theme = diagramThemeOf(scene);
    for (const id of ids) {
      const state = editableStyleOf(scene, id);
      if (state === null || !diagramTextEditable(scene, id, 'size')) continue;
      if (state.kind === 'shape' && bodyRelayoutLocked(scene as unknown as RelayoutScene, id)) continue;
      const data = scene.get(id as never)!.data as Data;
      const ownFont = state.ownFont.includes('size') ? state.ownFont : [...state.ownFont, 'size'];
      scene.update(id as never, { data: withTrait(data, { ...data.diagram, ownFont, textSize: size }) });
      const against = state.kind === 'shape' ? theme.font.size : themeLabelStyle(theme).fontSize;
      for (const t of textNodesOf(scene, id, state.kind)) {
        const { [UNCLAMPED_FONT_SIZE]: _, ...text } = scene.get(t as never)!.data as Data & { style?: Record<string, unknown> };
        writes.set(t, { ...text, style: resizeTextFace(text.style, size), [THEME_FONT_SIZE]: against });
      }
    }
    writeAll(scene, writes, opts.measure);
  });
}
