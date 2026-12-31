import { type RenderLayer } from '@weasel-js/core';
import type { DrawCommand } from '@weasel-js/renderer';
import { lerp, polygonFromPoints, polylineFromPoints } from '@weasel-js/geom';
import {
  dot, lerpPoint, normalize, scale, sub, transformPoint, transformPoint4, type Mat4, type Vec3,
} from '@weasel-js/geom/3d';
import {
  cameraEye, cameraViewProjection, ndcToScreen, poseMatrix, worldPoseOf, type Camera3d, type Pose3,
} from '@weasel-js/kernel3d';
import { byteHex, solid } from '@weasel-js/paint';
import { ON_PLANE, cutPolygon, type Corner } from './cut';
import type { RoomData, RoomScene } from './roomScene';

type Point = { x: number; y: number };
type Size = { width: number; height: number };
type Clip = readonly [number, number, number, number];

/** Where the light comes from: above, and from the room's front right. */
const LIGHT = normalize({ x: 0.4, y: 0.8, z: 0.45 });

/** Corner `i` of the unit cube: bit 0 is x, bit 1 is y, bit 2 is z. */
const CORNERS: readonly Vec3[] = Array.from({ length: 8 }, (_, i) => ({
  x: i & 1 ? 0.5 : -0.5, y: i & 2 ? 0.5 : -0.5, z: i & 4 ? 0.5 : -0.5,
}));
/** Its six faces, each as four corners in order around it. */
const FACES = [[0, 2, 6, 4], [1, 3, 7, 5], [0, 1, 5, 4], [2, 3, 7, 6], [0, 1, 3, 2], [4, 5, 7, 6]] as const;

/** A color as `#rrggbb`, each channel scaled by `k`. */
const hex = (rgb: RoomData['rgb'], k: number) => `#${rgb.map((c) => byteHex(c * k)).join('')}`;

/** The color a face facing `outward` is filled with: its node's color, darker the further it turns from the light. */
export function faceColor(rgb: RoomData['rgb'], outward: Vec3): string {
  const lit = Math.max(0, dot(normalize(outward), LIGHT));
  return hex(rgb, 0.45 + 0.6 * lit);
}

/** How far a clip-space point is in front of GL's near plane, `z = -w`: the camera draws where this is not negative. */
const ahead = (p: Clip) => p[2] + p[3];

/** A piece of a node's face: its corners, a point and unit normal of its plane, and how it is painted. */
interface Face {
  corners: readonly Corner<Vec3>[];
  at: Vec3;
  normal: Vec3;
  /** The side lit, of any length: out of its node, or into it for a wall seen from inside. */
  outward: Vec3;
  rgb: RoomData['rgb'];
  floor: boolean;
}

/** The unit normal of a polygon's plane by Newell's sum, or null for one with no area. */
function planeNormal(corners: readonly Vec3[]): Vec3 | null {
  let x = 0;
  let y = 0;
  let z = 0;
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length]!;
    x += (a.y - b.y) * (a.z + b.z);
    y += (a.z - b.z) * (a.x + b.x);
    z += (a.x - b.x) * (a.y + b.y);
  });
  const n = normalize({ x, y, z });
  return n.x === 0 && n.y === 0 && n.z === 0 ? null : n;
}

/**
 * The faces of a node the eye sees. From outside, those turned toward it: the others are hidden behind the node
 * itself. When none turns toward it, the eye is inside the box, and sees every wall from within, lit on that side.
 */
function facesToward(eye: Vec3, pose: Pose3, data: RoomData): Face[] {
  const matrix = poseMatrix(pose);
  const world = CORNERS.map((c) => transformPoint(matrix, c));
  const faces = FACES.flatMap((face): (Face & { toward: boolean })[] => {
    const corners = face.map((i) => world[i]!);
    const normal = planeNormal(corners);
    if (!normal) return [];
    const middle = corners.reduce((s, c) => ({ x: s.x + c.x / 4, y: s.y + c.y / 4, z: s.z + c.z / 4 }), { x: 0, y: 0, z: 0 });
    const outward = sub(middle, pose.position);
    return [{
      corners: corners.map((at) => ({ at, edge: true })), at: middle, normal, outward, rgb: data.rgb,
      floor: data.role === 'floor', toward: dot(outward, sub(eye, middle)) > 0,
    }];
  });
  const seen = faces.filter((f) => f.toward);
  return seen.length > 0 ? seen : faces.map((f) => ({ ...f, outward: scale(f.outward, -1) }));
}

/**
 * Every face, in the order to paint it so a nearer one covers a further one: a BSP tree over the faces, each split by
 * the plane of the one chosen there into the side away from the eye, painted first, the faces in that plane, and the
 * side toward the eye. Pieces keep the edges the split made unmarked, so an outline stays whole. Of faces in one plane,
 * the floor's go first.
 */
function paintOrder(faces: readonly Face[], eye: Vec3): Face[] {
  const order: Face[] = [];
  const visit = (list: readonly Face[]): void => {
    const [chosen, ...rest] = list;
    if (!chosen) return;
    const side = (p: Vec3) => dot(sub(p, chosen.at), chosen.normal);
    const front: Face[] = [];
    const back: Face[] = [];
    const level: Face[] = [chosen];
    for (const face of rest) {
      if (face.corners.every((c) => Math.abs(side(c.at)) < ON_PLANE)) {
        level.push(face);
        continue;
      }
      const cut = cutPolygon(face.corners, side, lerpPoint);
      if (cut.over.length > 0) front.push({ ...face, corners: cut.over });
      if (cut.under.length > 0) back.push({ ...face, corners: cut.under });
    }
    level.sort((a, b) => Number(b.floor) - Number(a.floor));
    const eyeFront = side(eye) >= 0;
    visit(eyeFront ? back : front);
    order.push(...level);
    visit(eyeFront ? front : back);
  };
  visit(faces);
  return order;
}

/** A polygon's outline as open lines, broken where a cut made the edge. */
function outlinesOf(corners: readonly Corner<Point>[]): Point[][] {
  const start = corners.findIndex((c) => !c.edge) + 1;
  const lines: Point[][] = [];
  let line: Point[] = [];
  for (let i = 0; i < corners.length; i++) {
    const corner = corners[(start + i) % corners.length]!;
    line.push(corner.at);
    if (corner.edge) continue;
    if (line.length > 1) lines.push(line);
    line = [];
  }
  return lines;
}

/**
 * A piece of a face as draw commands: filled as lit, and outlined along its own edges. It is cut where it crosses the
 * near plane, so a face reaching behind the camera keeps the part in front of it. None when too little is in front.
 */
function pieceCommands(
  corners: readonly Corner<Vec3>[], outward: Vec3, rgb: RoomData['rgb'], viewProjection: Mat4, size: Size,
): DrawCommand[] {
  const clip = corners.map(({ at, edge }): Corner<Clip> => ({ at: transformPoint4(viewProjection, at), edge }));
  const mix = (a: Clip, b: Clip, t: number): Clip =>
    [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];
  const shown = cutPolygon(clip, ahead, mix).over.map(({ at: p, edge }): Corner<Point> => ({
    at: ndcToScreen({ x: p[0] / p[3], y: p[1] / p[3] }, { x: 0, y: 0, ...size }), edge,
  }));
  if (shown.length === 0) return [];
  const path = polygonFromPoints(shown.map((c) => c.at));
  const fill = { paint: solid(faceColor(rgb, outward)) };
  const stroke = { paint: { color: hex(rgb, 0.4) }, width: { px: 1 } };
  if (shown.every((c) => c.edge)) return [{ kind: 'path', path, fill, stroke }];
  return [
    { kind: 'path', path, fill },
    ...outlinesOf(shown).map((line): DrawCommand => ({ kind: 'path', path: polylineFromPoints(line), stroke })),
  ];
}

// --8<-- [start:create-room-layer]
/**
 * The room's renderer, as the layer the canvas paints in the scene's place. Each node's world pose comes from the
 * scene, a move's preview included; the faces of every node the eye sees, the floor's among them, are put in depth
 * order by `paintOrder`, which cuts a face where another's plane passes through it, so boxes that cross each other or
 * sink through the floor are painted right at every point; each piece goes through the camera onto the screen; and
 * the canvas's own renderer paints the result.
 */
export function createRoomLayer(scene: RoomScene, camera: Camera3d): RenderLayer<unknown> {
  return {
    id: 'room',
    label: 'Room',
    space: 'screen',
    draw: (_data, _view, size) => {
      const viewProjection = cameraViewProjection(camera, size.width / size.height);
      const eye = cameraEye(camera);
      const faces = scene.renderOrderNodes().flatMap((node) => {
        const pose = worldPoseOf(scene, node.id);
        return pose ? facesToward(eye, pose, node.data) : [];
      });
      return paintOrder(faces, eye).flatMap(({ corners, outward, rgb }) =>
        pieceCommands(corners, outward, rgb, viewProjection, size));
    },
  };
}
// --8<-- [end:create-room-layer]
