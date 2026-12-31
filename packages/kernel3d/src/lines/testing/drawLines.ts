/**
 * The line pass's browser tests' shared drawing: a small canvas under a perspective camera, read back pixel by pixel.
 * Test-only: nothing in the package imports it.
 */
import { lengthTable } from '@weasel-js/geom';
import { add, cross, normalize, pointAtLength, scale, sub, type Vec3 } from '@weasel-js/geom/3d';
import { cameraEye, cameraFrame, createCamera, type Camera3d } from '../../orbit/camera';
import { logDepthAt } from '../../projection/logDepth';
import { projectPoint } from '../../projection/project';
import { packLines, type Line3 } from '../pack';
import { createLinePass, type LinePass } from '../pass';

export const W = 160;
export const H = 120;
export const camera = createCamera({ target: { x: 0, y: 0, z: 0 }, distance: 6, yaw: 0.5, pitch: 0.45 });

/** A level camera: at depth 6 a unit is about 24 px. */
export const level = createCamera({ target: { x: 0, y: 0, z: 0 }, distance: 6 });

/** The point `depth` in front of {@link level}, `right` to the right and `up` above. */
export function ahead(depth: number, right: number, up = 0): Vec3 {
  const eye = cameraEye(level);
  const forward = normalize(sub(level.target, eye));
  const side = normalize(cross(forward, { x: 0, y: 1, z: 0 }));
  return add(add(add(eye, scale(forward, depth)), scale(side, right)), { x: 0, y: up, z: 0 });
}

const passes: LinePass[] = [];

/** Frees every pass {@link drawLines} made; call it after each test. */
export function disposePasses(): void {
  for (const p of passes) p.dispose();
  passes.length = 0;
}

/**
 * `lines` drawn under `cam`, as RGBA bytes bottom row first; `depth` clears the depth buffer to it first. Given
 * `draws`, each is drawn by a pass draw of its own, after `lines`.
 */
export function drawLines(lines: Line3[], opts: { cam?: Camera3d; depth?: number; draws?: Line3[][] } = {}): Uint8Array {
  const cam = opts.cam ?? camera;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, stencil: true })!;
  gl.viewport(0, 0, W, H);
  gl.clearColor(0, 0, 0, 0);
  gl.clearDepth(opts.depth ?? 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const pass = createLinePass(gl);
  passes.push(pass);
  const frame = cameraFrame(cam, W / H);
  for (const batch of [lines, ...(opts.draws ?? [])]) {
    pass.draw(packLines(batch, frame.origin), frame.viewProjection, { width: W, height: H }, { logDepth: frame.logDepth });
  }
  const px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return px;
}

export type P = { x: number; y: number };

/** `p` in CSS pixels from the top-left, under `cam`. */
export const screen = (p: Vec3, cam: Camera3d = camera): P => projectPoint(p, { camera: cam, width: W, height: H })!;

/** The depth buffer value `p` would write under `cam`, 0 near to 1 far. */
export function depthOf(p: Vec3, cam: Camera3d = camera): number {
  const { origin, viewProjection: m, logDepth } = cameraFrame(cam, W / H);
  const q = sub(p, origin);
  const w = m[3]! * q.x + m[7]! * q.y + m[11]! * q.z + m[15]!;
  if (logDepth) return logDepthAt(w, logDepth);
  const z = m[2]! * q.x + m[6]! * q.y + m[10]! * q.z + m[14]!;
  return (z / w + 1) / 2;
}

function pixelOffset(p: P): number | undefined {
  const x = Math.floor(p.x);
  const y = H - 1 - Math.floor(p.y);
  return x >= 0 && x < W && y >= 0 && y < H ? (y * W + x) * 4 : undefined;
}

/** Whether the pixel under CSS point `p` (top-left origin) was painted. */
export const inked = (px: Uint8Array, p: P): boolean => {
  const i = pixelOffset(p);
  return i !== undefined && px[i + 3]! > 0;
};

/** The RGBA bytes of the pixel under CSS point `p` (top-left origin). */
export const pixelAt = (px: Uint8Array, p: P): number[] => {
  const i = pixelOffset(p);
  return i === undefined ? [] : Array.from(px.subarray(i, i + 4));
};

export const painted = (px: Uint8Array): P[] => {
  const out: P[] = [];
  for (let i = 0; i < W * H; i++) if (px[i * 4 + 3]! > 0) out.push({ x: i % W + 0.5, y: H - 1 - Math.floor(i / W) + 0.5 });
  return out;
};

export const unit = (a: P, b: P): P => {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
};

/** `along` pixels from `p` in direction `d`, and `across` to its left. */
export const offset = (p: P, d: P, along: number, across: number): P =>
  ({ x: p.x + d.x * along - d.y * across, y: p.y + d.y * along + d.x * across });

/** The point fraction `f` of the way along the polyline `points`, by length. */
export const at = (points: Vec3[], f: number): Vec3 => {
  const t = lengthTable([{ points: points.flatMap((p) => [p.x, p.y, p.z]), closed: false }], 3);
  return pointAtLength(t, f * t.total).point;
};

export const lerp3 = (a: Vec3, b: Vec3, f: number): Vec3 =>
  ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f });
