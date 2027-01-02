/**
 * A scene node's own fields in the scene vocabulary: `pickable="false"`, `scroll-with-parent="false"`, its `units` and `lod` as JSON, and the registry
 * keys of its `layout` and of a pose it takes from its children (`derive-pose`), since a function travels only by the name
 * a scene registers it under. A group's box goes here too (`box`), where what it draws does not give it.
 */
import {
  specsFromSerialized, stringifySnapshot, parseSnapshot, unionAabb, type NodeLod, type RectPose, type SceneRegistry, type UnitScope,
} from '@weasel-js/core';
import type { PoseLinear } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';
import { poseMovedBy } from '../geometry/placeBox';
import type { Matrix, SvgGroupNode } from '../types';
import { sceneMetaOf, withSceneMeta } from './sceneMeta';
import type { SvgDraftPose } from '../unpack/draftPose';
import type { SceneMetaAttrs } from './sceneMeta';
import type { SceneNode } from '../export/sceneSvgWalk';

/** The fields of a node a draft carries as the file holds them; absent, each is the scene's default. */
export interface SvgDraftFields {
  /** `false` for a node picking passes over. */
  pickable?: false;
  /** `false` for a node that stays put when its parent's content scrolls. */
  scrollWithParent?: false;
  /** The units the node's children are read in. */
  units?: UnitScope;
  /** Which representation it draws at each size. */
  lod?: NodeLod;
  /** The key its container layout was registered under. */
  layout?: string;
  /** The key of the function taking its pose from its children. */
  derivePose?: string;
}

type Registry = Pick<SceneRegistry<RectPose>, 'layout' | 'derivePose'>;

/** The key `table` holds `fn` under. */
const keyOf = (table: Readonly<Record<string, unknown>> | undefined, fn: unknown): string | undefined =>
  Object.keys(table ?? {}).find((key) => getOwn(table, key) === fn);

/** Whether `node` takes its pose from its children and nothing else from any node: what a key alone makes again. */
const hugs = (node: SceneNode): boolean =>
  node.derivePose !== undefined && node.dependsOn === 'children' && node.derivePath === undefined && node.consumesChildren !== true;

const NONE: Readonly<Record<string, string>> = Object.freeze({});

/** The attributes carrying `node`'s own fields, none for a field at its default. */
export function fieldAttrs(node: SceneNode, registry: Registry): Readonly<Record<string, string>> {
  if (node.pickable !== false && node.scrollWithParent !== false && node.units === undefined && node.lod === undefined && node.layout === undefined && node.derivePose === undefined) return NONE;
  const attrs: Record<string, string> = {};
  if (node.pickable === false) attrs.pickable = 'false';
  if (node.scrollWithParent === false) attrs['scroll-with-parent'] = 'false';
  if (node.units !== undefined) attrs.units = stringifySnapshot(node.units);
  if (node.lod !== undefined) attrs.lod = stringifySnapshot(node.lod);
  const layout = node.layout && keyOf(registry.layout, node.layout);
  if (layout !== undefined) attrs.layout = layout;
  const pose = hugs(node) ? keyOf(registry.derivePose, node.derivePose) : undefined;
  if (pose !== undefined) attrs['derive-pose'] = pose;
  return attrs;
}

/** `text` as node field `field` of a save, or `undefined` where a scene would refuse it. */
function savedField<K extends 'units' | 'lod'>(field: K, text: string | undefined): SvgDraftFields[K] | undefined {
  if (text === undefined) return undefined;
  try {
    const node = { id: '', kind: 'group', layer: '', pose: null, data: null, [field]: parseSnapshot(text) };
    const [spec] = specsFromSerialized({ version: 3, systemLayers: [{ id: '' }], nodes: [node] } as never, {});
    return spec![field] as SvgDraftFields[K];
  } catch {
    return undefined;
  }
}

/** The fields `attrs` carry; a malformed one is left out. */
export function fieldsOf(attrs: SceneMetaAttrs | undefined): SvgDraftFields {
  if (attrs === undefined) return {};
  const units = savedField('units', attrs.units);
  const lod = savedField('lod', attrs.lod);
  return {
    ...(attrs.pickable === 'false' ? { pickable: false as const } : {}),
    ...(attrs['scroll-with-parent'] === 'false' ? { scrollWithParent: false as const } : {}), ...(units ? { units } : {}), ...(lod ? { lod } : {}),
    ...(attrs.layout !== undefined ? { layout: attrs.layout } : {}), ...(attrs['derive-pose'] !== undefined ? { derivePose: attrs['derive-pose'] } : {}),
  };
}

/** What a file says of a field it cannot hold. */
export const NODE_LOSSES = {
  layers: 'which layer each node is on is not written; reopened, they are all on one',
  layout: 'a container\'s layout is not in the scene\'s registry, so it is not written; reopened, its children stay where they are',
  derived: 'a node that follows others is written as it stands; reopened, it no longer follows them',
  copies: 'the copies a node draws are written as shapes of their own; reopened, they no longer follow it',
  markClip: 'a clip a shape works out for itself is written as drawn; reopened, the shape clips to its own outline',
  page: 'a page\'s own lock, units, level of detail, and layout are not written',
  hiddenPage: 'a hidden page is written with all it holds hidden; reopened, the page itself is shown',
} as const;

/** Say which fields of `node` a saved document drops, all but its layer, which only the walk over every node can tell. */
export function sayNodeLosses(node: SceneNode, registry: Registry, warn: (message: string) => void): void {
  if (node.layout === undefined && node.copiesFromPose === undefined && node.clipFromPose === undefined && node.derivePath === undefined
    && node.derivePose === undefined && node.dependsOn === undefined) return;
  if (node.layout !== undefined && keyOf(registry.layout, node.layout) === undefined) warn(NODE_LOSSES.layout);
  if (node.copiesFromPose !== undefined) warn(NODE_LOSSES.copies);
  if (node.clipFromPose !== undefined && node.kind === 'mark') warn(NODE_LOSSES.markClip);
  const follows = (node.derivePath !== undefined && node.kind === 'mark') || node.derivePose !== undefined || (node.dependsOn !== undefined && node.dependsOn.length > 0);
  if (!follows || node.consumesChildren === true || (node.data as { pathEffect?: unknown } | undefined)?.pathEffect !== undefined) return;
  if (!hugs(node) || keyOf(registry.derivePose, node.derivePose) === undefined) warn(NODE_LOSSES.derived);
}

/** Say what a page node holds beside what a page is, `run` the page run it is in. */
export function sayPageLosses(page: SceneNode, run: SceneNode | undefined, warn: (message: string) => void): void {
  const { locked, hidden, units, lod, layout } = page;
  if (hidden || run?.hidden) warn(NODE_LOSSES.hiddenPage);
  if (locked || units !== undefined || lod !== undefined || layout !== undefined) warn(NODE_LOSSES.page);
}

const rectText = (r: { x: number; y: number; width: number; height: number }): string => `${r.x} ${r.y} ${r.width} ${r.height}`;
const rectOf = (text: string | undefined): { x: number; y: number; width: number; height: number } | null => {
  const n = text?.trim().split(/\s+/).map(Number);
  return n?.length === 4 && n.every(Number.isFinite) && n[2]! >= 0 && n[3]! >= 0 ? { x: n[0]!, y: n[1]!, width: n[2]!, height: n[3]! } : null;
};
const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

/** The saved box, where the drawing alone would not recover the authored pose. */
export function groupBoxAttrs(pose: RectPose, content: RectPose | null, fallback: RectPose | null): Record<string, string> {
  const turn = pose.rotation ?? 0;
  const given = fallback && !fallback.rotation && !fallback.transform
    && (['x', 'y', 'width', 'height'] as const).every((key) => near(fallback[key], pose[key]));
  if (turn === 0 && pose.transform === undefined && given) return {};
  return {
    box: rectText(pose), ...(content ? { 'box-content': rectText(content) } : {}),
    ...(turn !== 0 ? { 'box-turn': String(turn) } : {}), ...(pose.transform ? { 'box-linear': pose.transform.join(' ') } : {}),
  };
}

/** Carry a saved pose through a map, keeping a positive axis scale in an upright box's dimensions. */
function boxMovedBy(pose: SvgDraftPose, by: Matrix): SvgDraftPose {
  const [a, b, c, d, e, f] = by;
  if (b === 0 && c === 0 && a > 0 && d > 0 && !pose.rotation && !pose.transform) {
    return { x: a * pose.x + e, y: d * pose.y + f, width: a * pose.width, height: d * pose.height };
  }
  return poseMovedBy(pose, by);
}

function statedGroupBox(n: SvgGroupNode): { pose: SvgDraftPose; baseline: RectPose | null } | null {
  const attrs = sceneMetaOf(n);
  const rect = rectOf(attrs?.box);
  if (!rect) return null;
  const turn = Number(attrs!['box-turn'] ?? 0);
  const linear = attrs!['box-linear']?.trim().split(/\s+/).map(Number);
  const pose = {
    ...rect, ...(turn !== 0 && Number.isFinite(turn) ? { rotation: turn } : {}),
    ...(linear?.length === 4 && linear.every(Number.isFinite) ? { transform: linear as unknown as PoseLinear } : {}),
  };
  const baseline = rectOf(attrs!['box-content']);
  const frame = n.boxFrame;
  return frame
    ? { pose: boxMovedBy(pose, frame), baseline: baseline && unionAabb([boxMovedBy(baseline, frame)]) }
    : { pose, baseline };
}

/** The stated pose, carried with the group, then adjusted for edits to its content coordinates. */
export function groupPoseOf(n: SvgGroupNode, content: SvgDraftPose | null): SvgDraftPose | null {
  const stated = statedGroupBox(n);
  if (!stated) return null;
  const { pose, baseline } = stated;
  if (!baseline || !content || (['x', 'y', 'width', 'height'] as const).every((key) => near(baseline[key], content[key]))) return pose;
  const sx = baseline.width > 0 && content.width > 0 ? content.width / baseline.width : 1;
  const sy = baseline.height > 0 && content.height > 0 ? content.height / baseline.height : 1;
  return boxMovedBy(pose, [sx, 0, 0, sy, content.x - baseline.x * sx, content.y - baseline.y * sy]);
}

/** Move the metadata into the space its group is now written in. */
export function groupMetaForWrite(n: SvgGroupNode): SvgGroupNode['meta'] {
  const stated = n.boxFrame && statedGroupBox(n);
  if (!stated) return n.meta;
  const { pose, baseline } = stated;
  return withSceneMeta(n, {
    box: rectText(pose), 'box-turn': String(pose.rotation ?? 0), 'box-linear': (pose.transform ?? [1, 0, 0, 1]).join(' '),
    ...(baseline ? { 'box-content': rectText(baseline) } : {}),
  }).meta;
}
