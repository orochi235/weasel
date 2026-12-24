import { polygonFromPoints, polylineFromPoints, type DrawCommand, type RenderLayer } from '@weasel-js/core';
import { lerp } from '@weasel-js/geom';
import {
  distance2, dot, lerpPoint, normalize, sub, transformPoint, transformPoint4, type Mat4, type Vec3,
} from '@weasel-js/geom/3d';
import {
  cameraEye, cameraViewProjection, ndcToScreen, poseMatrix, worldPoseOf, type Camera3d, type Pose3,
} from '@weasel-js/kernel3d';
import { byteHex, solid } from '@weasel-js/paint';
import { cutPolygon, type Corner } from './cut';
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

/** One face of a node, turned toward the eye. */
interface Face {
  corners: readonly Vec3[];
  middle: Vec3;
  /** Out of its node, of any length. */
  outward: Vec3;
}

/** The faces of a node that turn toward the eye. The others are hidden behind the node itself. */
function facesToward(eye: Vec3, pose: Pose3): Face[] {
  const matrix = poseMatrix(pose);
  const world = CORNERS.map((c) => transformPoint(matrix, c));
  return FACES.flatMap((face): Face[] => {
    const corners = face.map((i) => world[i]!);
    const middle = corners.reduce((s, c) => ({ x: s.x + c.x / 4, y: s.y + c.y / 4, z: s.z + c.z / 4 }), { x: 0, y: 0, z: 0 });
    const outward = sub(middle, pose.position);
    return dot(outward, sub(eye, middle)) > 0 ? [{ corners, middle, outward }] : [];
  });
}

/**
 * A face cut by the floor: the pieces the floor may hide, and those it never does. A piece outside a face of the floor
 * that the eye is outside of too has nothing of the floor in front of it, and a piece outside none is in the floor or
 * behind it.
 */
function cutByFloor(face: Face, floor: readonly Face[]): { behind: Corner<Vec3>[]; before: Corner<Vec3>[][] } {
  const before: Corner<Vec3>[][] = [];
  let behind: Corner<Vec3>[] = face.corners.map((at) => ({ at, edge: true }));
  for (const { middle, outward } of floor) {
    const up = normalize(outward);
    const cut = cutPolygon(behind, (p) => dot(sub(p, middle), up), lerpPoint);
    if (cut.over.length > 0) before.push(cut.over);
    behind = cut.under;
  }
  return { behind, before };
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
 * near plane, so a face the camera stands inside of keeps the part in front of it. None when too little is in front.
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
 * scene, a move's preview included; its box goes through the camera onto the screen; and the canvas's own renderer
 * paints the result. What the floor may hide of the boxes is painted first, then the floor, then the rest of them, so
 * a box moved down through the floor sinks into it. Each part goes from the furthest box to the nearest, which is
 * enough depth order for boxes that do not cross.
 */
export function createRoomLayer(scene: RoomScene, camera: Camera3d): RenderLayer<unknown> {
  return {
    id: 'room',
    label: 'Room',
    space: 'screen',
    draw: (_data, _view, size) => {
      const viewProjection = cameraViewProjection(camera, size.width / size.height);
      const eye = cameraEye(camera);
      const solids = scene.renderOrderNodes().flatMap((node) => {
        const pose = worldPoseOf(scene, node.id);
        return pose ? [{ faces: facesToward(eye, pose), far: distance2(pose.position, eye), data: node.data }] : [];
      });
      const floor = solids.find((s) => s.data.role === 'floor');
      const boxes = solids.filter((s) => s !== floor).sort((a, b) => b.far - a.far);
      const behind: DrawCommand[] = [];
      const before: DrawCommand[] = [];
      for (const { faces, data } of boxes) {
        for (const face of faces) {
          const cut = cutByFloor(face, floor?.faces ?? []);
          const draw = (piece: Corner<Vec3>[]) => pieceCommands(piece, face.outward, data.rgb, viewProjection, size);
          behind.push(...draw(cut.behind));
          before.push(...cut.before.flatMap(draw));
        }
      }
      const slab = floor?.faces.flatMap(({ corners, outward }) =>
        pieceCommands(corners.map((at) => ({ at, edge: true })), outward, floor.data.rgb, viewProjection, size));
      return [...behind, ...(slab ?? []), ...before];
    },
  };
}
// --8<-- [end:create-room-layer]
