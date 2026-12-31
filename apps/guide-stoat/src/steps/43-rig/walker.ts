import { autoSkin, type Joint, type Skeleton, type Skin } from '@weasel-js/animator';
import { asNodeId, createScene, pathNode, type RectPose, type Scene } from '@weasel-js/core';
import { ellipsePath, polygonFromPoints, rectPath, roundRectPath, type Path } from '@weasel-js/geom';
import type { Fill, Stroke } from '@weasel-js/paint';
import type { NodeId } from '@weasel-js/routing';

/** What every node holds: its outline, which the default painter fits to its pose, and its paint. */
export interface WalkerData {
  path: Path;
  fill: Fill;
  stroke?: Stroke;
}
export type WalkerLayer = 'walker';
export type WalkerScene = Scene<WalkerData, WalkerLayer>;

/** Where the hip rests, and where the ground is, in world units. A leg reaches from the hip to the ground. */
const HIP = { x: 330, y: 130 };
export const GROUND = 210;
/** What a view of the walk has to show: the head at its highest, a stride to each side of the hip, and a strip of the
 *  ground. */
export const WALK_BOUNDS: RectPose = { x: HIP.x - 65, y: HIP.y - 100, width: 130, height: GROUND + 12 - (HIP.y - 100) };
/** The two bones of a leg, hip to knee and knee to ankle. */
const THIGH = 40;
const SHIN = 40;
/** Half a leg's width, how far its toe reaches forward, how tall its foot is, and how far apart its points are. */
const HALF = 7;
const TOE = 12;
const FOOT = 8;
const STEP = 8;
/** The foot's bone, from the ankle to the tip of the sole. */
const FOOT_LENGTH = HALF + TOE;

// --8<-- [start:joints]
/** A joint at rest: placed and turned in its parent's frame, or in the world for a root. */
const joint = (name: string, parent: string | null, x: number, y: number, rotation = 0): Joint => ({
  name, parent, bind: { x, y, rotation, scaleX: 1, scaleY: 1 },
});

/** One leg's joints, named for the bone that starts at each. The thigh points down from the hip; the foot turns
 *  forward at the ankle, and the toe joint ends the foot's bone, at the tip of the sole, with none of its own. */
const leg = (side: 'front' | 'back'): Joint[] => [
  joint(`${side}Thigh`, 'hip', 0, 0, Math.PI / 2),
  joint(`${side}Shin`, `${side}Thigh`, THIGH, 0),
  joint(`${side}Foot`, `${side}Shin`, SHIN, 0, -Math.PI / 2),
  joint(`${side}Toe`, `${side}Foot`, FOOT_LENGTH, 0),
];

/** The walker's skeleton: the hip, and a leg on each side of it, every joint after its parent. */
export const WALKER: Skeleton = { joints: [joint('hip', null, HIP.x, HIP.y), ...leg('back'), ...leg('front')] };
// --8<-- [end:joints]

/** Node ids are branded strings: `asNodeId` makes one from a name the app chooses. */
export const ID = {
  ground: asNodeId('ground'), shadow: asNodeId('shadow'), backLeg: asNodeId('backLeg'),
  body: asNodeId('body'), head: asNodeId('head'), frontLeg: asNodeId('frontLeg'),
};

/** Every `STEP` units from `from` to `to`, both ends included. */
const along = (from: number, to: number): number[] =>
  Array.from({ length: Math.abs(to - from) / STEP + 1 }, (_, i) => from + Math.sign(to - from) * i * STEP);

/** A leg standing straight under the hip, as one outline with a point every few units, so a bend has points to move:
 *  down its front edge, out along the toe, and back up its rear edge. */
export const LEG_PATH = polygonFromPoints([
  ...along(HIP.y, GROUND - FOOT).map((y) => ({ x: HIP.x + HALF, y })),
  { x: HIP.x + HALF + TOE, y: GROUND - FOOT },
  { x: HIP.x + HALF + TOE, y: GROUND },
  ...along(GROUND, HIP.y).map((y) => ({ x: HIP.x - HALF, y })),
]);

const INK: Stroke = { paint: { color: '#1f2d44' }, width: 2, join: 'round' };

/** A node of the walker's one layer: `pathNode` keeps the outline in `data.path` and poses the node at its bounds. */
const part = (id: NodeId, path: Path, paint: Omit<WalkerData, 'path'>) =>
  pathNode<Omit<WalkerData, 'path'>, WalkerLayer>(id, path, paint, { layer: 'walker' });

/** The walker standing at rest, on the ground, in paint order. Nothing is parented: a rig writes its nodes in world
 *  space. */
const NODES = [
  part(ID.ground, rectPath(HIP.x - 1500, GROUND, 3000, 120), { fill: { paint: { color: '#d9c7a7' } } }),
  // Posed as the walk's first frame has it, so a walk stopped there has nothing to write.
  part(ID.shadow, ellipsePath({ x: 296, y: GROUND - 5, width: 68, height: 10 }), {
    fill: { paint: { color: '#000000', opacity: 0.2 } },
  }),
  part(ID.backLeg, LEG_PATH, { fill: { paint: { color: '#4a6fa5' } }, stroke: INK }),
  part(ID.body, roundRectPath(HIP.x - 18, HIP.y - 62, 36, 68, 12), {
    fill: { paint: { color: '#e07a5f' } }, stroke: INK,
  }),
  part(ID.head, ellipsePath({ x: HIP.x - 15, y: HIP.y - 96, width: 30, height: 30 }), {
    fill: { paint: { color: '#f2cc8f' } }, stroke: INK,
  }),
  part(ID.frontLeg, LEG_PATH, { fill: { paint: { color: '#6b93cf' } }, stroke: INK }),
];

/** The walker's document, made new on each visit. */
export function createWalkerScene(): WalkerScene {
  return createScene<WalkerData, WalkerLayer>({ systemLayers: [{ id: 'walker' }], initial: NODES });
}

// --8<-- [start:bindings]
/** The body and the head ride the hip whole. */
export const BINDINGS: Readonly<Record<string, readonly NodeId[]>> = { hip: [ID.body, ID.head] };

/** One leg's joints and the hip above them. Weighed against the whole skeleton, a leg's points would lie as near the
 *  other leg's bones as their own, since both legs stand in one place at rest. */
const chainOf = (side: 'front' | 'back'): Skeleton => ({
  joints: WALKER.joints.filter((j) => j.name === 'hip' || j.name.startsWith(side)),
});

/** Each leg's path bends by weights `autoSkin` reads off its own chain: a point follows the bones nearest it. */
export const SKINS: Readonly<Record<NodeId, Skin>> = {
  [ID.backLeg]: autoSkin(LEG_PATH, chainOf('back')),
  [ID.frontLeg]: autoSkin(LEG_PATH, chainOf('front')),
};
// --8<-- [end:bindings]
