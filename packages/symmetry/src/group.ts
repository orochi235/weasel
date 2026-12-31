import { invert, multiply, poseFrameOf, translate, type Affine, type Point, type PoseLinear, type Rect } from '@weasel-js/geom';
import {
  clipNothing, nodeAsShown, scenePoseFrame, worldPoses, type AddNodeSpec, type CopiesFromPoseFn, type Scene,
  type SceneRegistry,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import {
  DEFAULT_SYMMETRY, SYMMETRY_KINDS, symmetryTransforms, type SymmetryExtent, type SymmetrySpec, type WallpaperCell,
} from './kinds';

/** What a symmetry group keeps in its `data`. Its center is its pose. */
export interface SymmetryGroupData {
  symmetry: SymmetrySpec;
}

/** The box a symmetry group is posed at: empty, at its center. */
export type SymmetryPose = Rect;

/** Where a group's copies turn and reflect about: the middle of its pose. */
export function centerOfPose(pose: unknown): Point {
  const p = pose as Partial<SymmetryPose>;
  return { x: (p.x ?? 0) + (p.width ?? 0) / 2, y: (p.y ?? 0) + (p.height ?? 0) / 2 };
}

/** The pose that puts a group's center at `c`. */
export function poseAtCenter(c: Point): SymmetryPose {
  return { x: c.x, y: c.y, width: 0, height: 0 };
}

/** World point `center`, as shown, as the center of a group stored under `parent`, or `null` when `parent`'s frame
 *  is singular and no stored center draws there. Read back through {@link symmetryOf}, it is `center` again. */
export function centerUnder(scene: Scene<unknown, string, unknown>, center: Point, parent: NodeId | null): Point | null {
  if (parent === null) return center;
  const local = scenePoseFrame(scene).localUnder(parent, poseAtCenter(center));
  return local === null ? null : centerOfPose(local);
}

const CELL_KINDS: readonly string[] = ['none', 'mirror', 'both', 'point', 'radial', 'kaleidoscope'] satisfies WallpaperCell[];

/** {@link DEFAULT_SYMMETRY} with an extent of its own, for a spec someone may edit. */
const freshDefault = (): SymmetrySpec => ({ ...DEFAULT_SYMMETRY, extent: { ...DEFAULT_SYMMETRY.extent } });

const isExtent = (v: unknown): v is SymmetryExtent =>
  typeof v === 'object' && v !== null && (['x', 'y', 'width', 'height'] as const)
    .every((k) => typeof (v as Record<string, unknown>)[k] === 'number');

/**
 * The spec a group's `data` holds, with any field it lacks at its default, and any it holds of the wrong type, as a
 * file can: a kind or a cell the table does not name as its own, an extent that is not a box of numbers, or a number
 * or a flag that is not one.
 */
export function symmetrySpecOf(data: unknown): SymmetrySpec {
  const s: unknown = (data as Partial<SymmetryGroupData> | null | undefined)?.symmetry;
  if (typeof s !== 'object' || s === null) return freshDefault();
  const out: Record<string, unknown> = { ...freshDefault() };
  for (const [k, v] of Object.entries(s)) {
    if (k === 'glideRows') {
      if (typeof v === 'boolean') out.glideRows = v;
    } else if (Object.hasOwn(out, k) && typeof v === typeof out[k]) out[k] = v;
  }
  if (!Object.hasOwn(SYMMETRY_KINDS, out.kind as string)) out.kind = DEFAULT_SYMMETRY.kind;
  if (!CELL_KINDS.includes(out.cell as string)) out.cell = DEFAULT_SYMMETRY.cell;
  if (!isExtent(out.extent)) out.extent = freshDefault().extent;
  return out as unknown as SymmetrySpec;
}

/** The inverse of a usable linear frame, or null for the unframed fallback. */
export function inverseLinearFrame(frame: PoseLinear | null | undefined): Affine | null {
  if (!frame) return null;
  const back = invert([...frame, 0, 0]);
  return back?.every(Number.isFinite) ? back : null;
}

/** The linear part of the frame `pose` draws in, its turn, mirror, scale or skew, or `null` for none. */
export function frameOfPose(pose: unknown): PoseLinear | null {
  const f = poseFrameOf(pose);
  if (f === null || (f[0] === 1 && f[1] === 0 && f[2] === 0 && f[3] === 1)) return null;
  const linear: PoseLinear = [f[0], f[1], f[2], f[3]];
  return inverseLinearFrame(linear) ? linear : null;
}

/**
 * `ms`, affines made about `center` in a frame whose linear part is `frame`, as world affines: each conjugated by the
 * frame about the center, so an axis at an angle in the frame lies at that angle turned with it, and a step or a
 * lattice scales with it. `ms` as they are with no frame, or a singular one, under which everything draws flat.
 */
export function inFrame(ms: Affine[], center: Point, frame: PoseLinear | null | undefined): Affine[] {
  if (!frame || !inverseLinearFrame(frame)) return ms;
  const about = multiply(translate(center.x, center.y), multiply([...frame, 0, 0], translate(-center.x, -center.y)));
  const back = invert(about);
  if (back === null || !back.every(Number.isFinite)) return ms;
  return ms.map((m) => multiply(about, multiply(m, back)));
}

/** A symmetry group's copies: the `copiesFromPose` every group carries. They are built in the group's frame, so a
 *  turn, mirror or scale on the group or a container above it turns, mirrors or scales the whole drawing. */
export const symmetryCopies: CopiesFromPoseFn<unknown> = (pose, node) => {
  const center = centerOfPose(pose);
  return inFrame(symmetryTransforms(symmetrySpecOf(node.data), center), center, frameOfPose(pose));
};

/** The registry key a group's `copiesFromPose` is saved under. */
export const SYMMETRY_COPIES_KEY = 'weasel-symmetry:copies';
/** A registry key for core's `clipNothing` as a symmetry group's
 *  `clipFromPose`, registered so a save naming it loads. */
export const SYMMETRY_CLIP_KEY = 'weasel-symmetry:no-clip';

/**
 * The entries a scene needs to save and restore symmetry groups: pass it to
 * `createScene({ registry })`, merged with any of your own. Without it a
 * group still draws its copies, but `toJSON` refuses the scene.
 */
export const symmetryRegistry: Required<Pick<SceneRegistry<unknown>, 'copiesFromPose' | 'clipFromPose'>> = {
  copiesFromPose: { [SYMMETRY_COPIES_KEY]: symmetryCopies },
  clipFromPose: { [SYMMETRY_CLIP_KEY]: clipNothing },
};

/** What {@link symmetryGroupSpec} builds a group from. */
export interface SymmetryGroupOptions<TLayer extends string = string> {
  layer: TLayer;
  center: Point;
  symmetry?: Partial<SymmetrySpec>;
  id?: NodeId;
  parent?: NodeId | null;
  index?: number;
}

/** The `scene.add` spec for a new, empty symmetry group. */
export function symmetryGroupSpec<TLayer extends string>(
  opts: SymmetryGroupOptions<TLayer>,
): AddNodeSpec<SymmetryGroupData, TLayer, SymmetryPose> {
  return {
    kind: 'group',
    layer: opts.layer,
    pose: poseAtCenter(opts.center),
    data: { symmetry: { ...freshDefault(), ...opts.symmetry } },
    copiesFromPose: symmetryCopies as CopiesFromPoseFn<SymmetryPose, SymmetryGroupData, TLayer>,
    ...(opts.id !== undefined ? { id: opts.id } : {}),
    ...(opts.parent !== undefined ? { parent: opts.parent } : {}),
    ...(opts.index !== undefined ? { index: opts.index } : {}),
  };
}


/** Whether `id` names a symmetry group in `scene`. */
export function isSymmetryGroup(scene: Scene<unknown, string, unknown>, id: NodeId | string | null | undefined): boolean {
  if (id == null) return false;
  const node = scene.get(id as NodeId);
  return node?.kind === 'group' && node.copiesFromPose === symmetryCopies;
}

/** The nearest symmetry group holding `id`, or `id` itself when it is one. */
export function symmetryGroupOf(scene: Scene<unknown, string, unknown>, id: NodeId | string): NodeId | null {
  let cur: NodeId | null = id as NodeId;
  const seen = new Set<string>();
  while (cur !== null && !seen.has(cur)) {
    if (isSymmetryGroup(scene, cur)) return cur;
    seen.add(cur);
    cur = scene.get(cur)?.parent ?? null;
  }
  return null;
}

/** What {@link symmetryOf} reads of a group. */
export interface SymmetryReading {
  spec: SymmetrySpec;
  /** The world point its copies turn and reflect about. */
  center: Point;
  /** The linear part of the frame the group draws in, its own turn, mirror or scale and its containers', which its
   *  spec's angles and distances are measured in; absent for none. */
  frame?: PoseLinear;
}

/** The spec, world center and frame of group `id`, or `null` when it is not
 *  one. The center is where its copies turn and reflect about, in a group
 *  inside a frame as well as at the top of the scene. */
export function symmetryOf(scene: Scene<unknown, string, unknown>, id: NodeId | string | null): SymmetryReading | null {
  if (!isSymmetryGroup(scene, id)) return null;
  const node = nodeAsShown(scene.overrides, scene.get(id as NodeId)!);
  const pose = worldPoses(scene, 'shown')(node.id);
  const frame = frameOfPose(pose);
  return { spec: symmetrySpecOf(node.data), center: centerOfPose(pose), ...(frame ? { frame } : {}) };
}

/**
 * Every transform a path inside group `id` should stay its own image under
 * while it is edited: its kind's point group, in the group's frame. In world
 * coordinates, for the `pathSymmetry` dep.
 */
export function editSymmetries(scene: Scene<unknown, string, unknown>, id: NodeId | string | null): Affine[] {
  const g = symmetryOf(scene, id);
  return g === null ? [] : inFrame(SYMMETRY_KINDS[g.spec.kind].pointGroup(g.spec, g.center), g.center, g.frame);
}
