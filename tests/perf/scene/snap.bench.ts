/**
 * What a frame of snapping costs: gathering the sources' candidates and resolving them, for 2D moves and point
 * gestures over small and large scenes, and for 3D ones, which reach targets at any depth.
 *
 * Run on the fleet, both sides of a change in one job (`tests/perf/ab.mjs`):
 *   onto do --kind bench --solo --out snap-ab -- node tests/perf/ab.mjs --base <sha> --packages core,kernel3d,guides,measure,diagram --out snap-ab -- npx vitest run --config tests/perf/vitest.scene-bench.config.ts tests/perf/scene/snap.bench.ts
 * It prints a line per case as it finishes and writes every raw time to one JSON file under `$WEASEL_PERF_OUT` (default
 * `tests/perf/results/`).
 */
import { it } from 'vitest';
import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, hostname, loadavg, release } from 'node:os';
import { dirname, join } from 'node:path';
import { IDENTITY_POSE_COMPOSITION, createScene, pathSnapSource, type AnyScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { createSnapSession2dForTests } from '@weasel-js/core/test-seams';
import { alignmentSnapSource, gridSnapSource, guideSnapSource, spacingSnapSource } from '@weasel-js/guides';
import {
  alignPlaneSource, boxSnapSource, createCamera, createSnap3dDep, groundGridSource, pose3, projectPoint, screenBoxOf,
  type Pose3, type Viewport3d,
} from '@weasel-js/kernel3d';

const OUT = process.env.WEASEL_PERF_OUT ?? 'tests/perf/results';
const FRAMES = Number(process.env.SNAP_FRAMES ?? 200);
const WARMUP = 60;
const FREE = { suspend: false, constrain: false };
const TOTAL = 15;

const records: Record<string, unknown>[] = [];
const median = (xs: readonly number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;

/** Time `frame(i)` once a sample, or `reps` times where one is too short to time. How many of them snapped is
 *  recorded beside the times: two sides that differ there did different work. */
function time(name: string, frame: (i: number) => { held: boolean }, reps: number): void {
  for (let i = 0; i < WARMUP * reps; i++) frame(i);
  const times: number[] = [];
  let held = 0;
  for (let f = 0; f < FRAMES; f++) {
    const t0 = performance.now();
    for (let r = 0; r < reps; r++) if (frame(f * reps + r).held) held++;
    times.push((performance.now() - t0) / reps);
  }
  records.push({ case: name, unit: 'ms', held: held / (FRAMES * reps), times });
  console.log(`${String(records.length).padStart(2)}/${TOTAL}  ${name.padEnd(44)} median ${median(times).toFixed(4).padStart(9)} ms  held ${(held / (FRAMES * reps)).toFixed(2)}`);
}

/** A repeatable spread of numbers in [0, 1). */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a * 1664525 + 1013904223) >>> 0;
    return a / 4294967296;
  };
}

/** `n` rects scattered over a square that holds about the same number of them per unit at every size. */
function flat(n: number): { scene: AnyScene; ids: string[]; side: number } {
  const r = rng(n);
  const side = Math.sqrt(n) * 60;
  const scene = createScene<object, 'default', { x: number; y: number; width: number; height: number }>({
    systemLayers: [{ id: 'default', visible: true, locked: false }],
  });
  const ids = Array.from({ length: n }, () => scene.add({
    kind: 'mark', layer: 'default', data: {},
    pose: { x: r() * side, y: r() * side, width: 10 + r() * 40, height: 10 + r() * 40 },
  }) as string);
  return { scene: scene as unknown as AnyScene, ids, side };
}

function session2d(n: number, gesture: 'move' | 'point'): (i: number) => { held: boolean } {
  const { scene, ids, side } = flat(n);
  const guides = Array.from({ length: 8 }, (_, i) => ({ id: `g${i}`, axis: i % 2 ? 'x' as const : 'y' as const, offset: (i * side) / 8 }));
  const sources = [
    ...(gesture === 'point' ? [pathSnapSource()] : [spacingSnapSource({ filter: (node) => ids.indexOf(node.id) < 40 })]),
    guideSnapSource({ getGuides: () => guides }), alignmentSnapSource(), gridSnapSource({ spacing: 20 }),
  ];
  const press = { x: side / 2, y: side / 2 };
  const session = createSnapSession2dForTests({
    scene, sources, gesture, press, view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, reachPx: 8,
    ...(gesture === 'move' ? { ids: [ids[n >> 1]!] } : {}),
  });
  return (i) => session.at({ x: press.x + (i % 97) * 1.3, y: press.y + (i % 89) * 0.9 }, FREE);
}

/** A source that yields nothing but what it culls: 2000 points tested against one probe. */
function cullOnly(): (i: number) => { held: boolean } {
  const guides = Array.from({ length: 2000 }, (_, i) => ({ id: `g${i}`, axis: i % 2 ? 'x' as const : 'y' as const, offset: 1000 + i * 40 }));
  const session = createSnapSession2dForTests({
    scene: flat(1).scene, sources: [guideSnapSource({ getGuides: () => guides })], gesture: 'point', press: { x: 0, y: 0 },
    view: { x: 0, y: 0, scale: { x: 1, y: 1 } }, reachPx: 8,
  });
  return (i) => session.at({ x: i % 97, y: i % 89 }, FREE);
}

/** Boxes standing on the ground, `lattice` sharing their planes or each on planes of its own. */
function session3d(n: number, pitch: number, gesture: 'move' | 'point', lattice: boolean): (i: number) => { held: boolean } {
  const r = rng(n);
  const side = Math.ceil(Math.sqrt(n));
  const spacing = 3;
  const span = side * spacing;
  const scene = createScene<object, 'solids', Pose3>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'solids' }],
    initial: Array.from({ length: n }, (_, i) => ({
      kind: 'mark' as const, layer: 'solids' as const, data: {},
      pose: pose3(lattice
        ? { x: (i % side) * spacing, y: 0.5, z: Math.floor(i / side) * spacing }
        : { x: r() * span, y: 0.5, z: r() * span }),
    })),
  });
  const vp: Viewport3d = {
    camera: createCamera({ distance: 40, pitch, yaw: 0.4, target: { x: span / 2, y: 0.5, z: span / 2 } }), width: 1200, height: 800,
  };
  const world = { scene, viewport: () => vp };
  const dep = createSnap3dDep(world, {
    sources: [boxSnapSource(world), alignPlaneSource(world), groundGridSource({ world, step: 1 })],
  });
  // The box nearest the middle of the view, so the subject is drawn.
  const off = (node: NodeId) => {
    const { x, z } = scene.get(node)!.pose.position;
    return Math.hypot(x - span / 2, z - span / 2);
  };
  const id = [...scene.renderOrder()].reduce((a, b) => (off(b) < off(a) ? b : a));
  const at = screenBoxOf(world, id, vp)!;
  const press = gesture === 'move' ? { x: at.x + at.width / 2, y: at.y + at.height / 2 } : projectPoint({ x: span / 2, y: 0, z: span / 2 }, vp)!;
  const session = dep.begin!({ gesture, press, ...(gesture === 'move' ? { ids: [id] } : {}) });
  return (i) => session.at({ x: press.x + (i % 120) * 1.3, y: press.y + (i % 90) * 0.9 }, FREE);
}

function machine(): Record<string, unknown> {
  let sha = 'unknown';
  try {
    sha = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch { /* not a checkout */ }
  return { host: hostname(), cpu: cpus()[0]?.model, cores: cpus().length, os: release(), node: process.version, loadavg: loadavg(), sha };
}

it('snap: what a frame of it costs', () => {
  const started = machine();
  console.log(`snap at ${String(started.sha)} on ${String(started.host)}`);
  for (const n of [10, 200, 5000]) {
    const reps = n > 1000 ? 2 : 10;
    time(`2D move, ${n} rects`, session2d(n, 'move'), reps);
    time(`2D point, ${n} rects`, session2d(n, 'point'), reps);
  }
  time('2D point, 2000 guides all out of reach', cullOnly(), 50);
  for (const [view, pitch] of [['steep', 0.6], ['low', 0.1]] as const) {
    for (const n of [50, 10_000]) time(`3D move, ${n} boxes in a lattice, ${view}`, session3d(n, pitch, 'move', true), 1);
    time(`3D move, 10000 boxes scattered, ${view}`, session3d(10_000, pitch, 'move', false), 1);
    time(`3D point, 10000 boxes scattered, ${view}`, session3d(10_000, pitch, 'point', false), 1);
  }
  const file = OUT.endsWith('.json') ? OUT : join(OUT, `snap-${Date.now()}.json`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify({ schema: 'weasel-snap-bench/1', started, ended: machine(), frames: FRAMES, records }, null, 1));
  console.log(`wrote ${file}`);
}, 3_600_000);
