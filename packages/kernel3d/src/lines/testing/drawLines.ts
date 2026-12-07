/**
 * The line pass's browser tests' shared drawing: a small canvas under a perspective camera, read back pixel by pixel.
 * Test-only: nothing in the package imports it.
 */
import { lengthTable } from '@weasel-js/geom';
import { pointAtLength, type Vec3 } from '@weasel-js/geom/3d';
import { cameraViewProjection, createCamera, type Camera3d } from '../../camera';
import { projectPoint } from '../../project';
import { packLines, type Line3 } from '../pack';
import { createLinePass, type LinePass } from '../pass';

export const W = 160;
export const H = 120;
export const camera = createCamera({ target: { x: 0, y: 0, z: 0 }, distance: 6, yaw: 0.5, pitch: 0.45 });

const passes: LinePass[] = [];

/** Frees every pass {@link drawLines} made; call it after each test. */
export function disposePasses(): void {
  for (const p of passes) p.dispose();
  passes.length = 0;
}

/** `lines` drawn under `cam`, as straight RGBA bytes bottom row first; `depth` clears the depth buffer to it first. */
export function drawLines(lines: Line3[], opts: { cam?: Camera3d; depth?: number } = {}): Uint8Array {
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
  pass.draw(packLines(lines), cameraViewProjection(cam, W / H), { width: W, height: H });
  const px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return px;
}

export type P = { x: number; y: number };

/** `p` in CSS pixels from the top-left, under `cam`. */
export const screen = (p: Vec3, cam: Camera3d = camera): P => projectPoint(p, { camera: cam, width: W, height: H })!;

/** The depth buffer value `p` would write under `cam`, 0 near to 1 far. */
export function depthOf(p: Vec3, cam: Camera3d = camera): number {
  const m = cameraViewProjection(cam, W / H);
  const z = m[2]! * p.x + m[6]! * p.y + m[10]! * p.z + m[14]!;
  const w = m[3]! * p.x + m[7]! * p.y + m[11]! * p.z + m[15]!;
  return (z / w + 1) / 2;
}

/** Whether the pixel under CSS point `p` (top-left origin) was painted. */
export const inked = (px: Uint8Array, p: P): boolean => {
  const x = Math.floor(p.x);
  const y = H - 1 - Math.floor(p.y);
  return x >= 0 && x < W && y >= 0 && y < H && px[(y * W + x) * 4 + 3]! > 0;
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
