/**
 * The page half of `selection-highlight.spec.ts`, imported over vite's `@fs`
 * route: the shape-following selection outline drawn two ways over the same
 * selected wavy paths, the traced edge stroked outward and the ink grown on
 * the GPU, timed interleaved.
 */
import { WeaselRenderer, type DrawCommand } from '@weasel-js/renderer';
import { pathFromD, translatePath, type Path } from '@weasel-js/geom';
import { createScene, asNodeId } from '@weasel-js/core/engine';
import { createShapeOutliner, shapeOutlineCommands } from '../../../packages/editing/src/chrome/shapeOutline';
import { inkCommandOf, inkOutlineCommands, inkTraces } from '../../../packages/editing/src/chrome/shapeHighlight';
import { timeInterleaved } from './frameTiming';

export interface Setup { root: string; w: number; h: number; dpr: number; counts: number[] }

export interface VariantTiming {
  id: string;
  net: number[];
  gpu: (number | null)[];
}

interface Variant { id: string; frame: () => void }

const SEGMENTS = 200;
const RED = { kind: 'solid', color: '#f00' } as const;
const OUTLINE = { paint: { kind: 'solid', color: '#f0e0a8' }, width: 2 } as const;

let gl: WebGL2RenderingContext;
let renderer: WeaselRenderer;
let variants: Variant[] = [];
let glRenderer = '';

export function init(s: Setup): { glRenderer: string; timer: boolean } {
  const canvas = document.createElement('canvas');
  canvas.width = s.w * s.dpr;
  canvas.height = s.h * s.dpr;
  gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, stencil: true })!;
  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  glRenderer = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  renderer = new WeaselRenderer({ gl, width: s.w, height: s.h, dpr: s.dpr });
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const viewMatrix = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

  const wave = (ox: number, oy: number): Path => {
    let d = `M ${ox} ${oy}`;
    for (let i = 0; i < SEGMENTS; i++) {
      const x = ox + i + 1;
      const y = oy + (i % 2 ? 12 : -12);
      d += ` C ${x - 0.66} ${y} ${x - 0.33} ${y} ${x} ${oy + (i % 3) * 4}`;
    }
    return pathFromD(d);
  };

  for (const n of s.counts) {
    const scene = createScene<unknown, 'main', Path>({ systemLayers: [{ id: 'main' }] });
    const ids: string[] = [];
    for (let i = 0; i < n; i++) {
      const id = `p${i}`;
      ids.push(id);
      scene.add({
        id: asNodeId(id), kind: 'mark', layer: 'main',
        data: { stroke: { paint: RED, width: 6, join: 'round', cap: 'round' } },
        pose: wave(40 + (i % 5) * 250, 40 + Math.floor(i / 5) * 75),
      } as never);
    }
    const reads = { scene: scene as never, poseOf: (id: string) => scene.get(asNodeId(id))!.pose, inFlight: () => false };
    const ink = inkTraces(ids, reads, 1);
    const traced = createShapeOutliner().outline(ids, reads, 1).paths;
    // Two places a move alternates between, so each frame draws the ink somewhere new.
    const moved = [0, 3].map((dx) => ink.reaches.map((reach) => ({ ...reach, silhouette: translatePath(reach.silhouette, dx, 0) })));
    let flip = 0;
    // The selected paths themselves, under the outline, as the canvas draws them.
    const scenery: DrawCommand = { kind: 'group', children: ink.reaches.map((reach) => inkCommandOf(reach, RED)) };
    const frame = (cmds: () => DrawCommand[]) => () => {
      renderer.render([scenery, ...cmds()], viewMatrix);
    };
    variants.push(
      { id: `traced ${n}`, frame: frame(() => shapeOutlineCommands(traced, OUTLINE, view)) },
      { id: `grown ${n}`, frame: frame(() => inkOutlineCommands(ink.reaches, OUTLINE, 2, view, s.dpr)) },
      { id: `grown moving ${n}`, frame: frame(() => inkOutlineCommands(moved[flip ^= 1]!, OUTLINE, 2, view, s.dpr)) },
    );
  }
  for (const v of variants) for (let i = 0; i < 3; i++) v.frame();
  gl.finish();
  return { glRenderer, timer: gl.getExtension('EXT_disjoint_timer_query_webgl2') !== null };
}

function collectGpu(ext: { GPU_DISJOINT_EXT: number }, qs: WebGLQuery[]): Promise<(number | null)[]> {
  return new Promise((resolve) => {
    const t0 = performance.now();
    const poll = (): void => {
      const ready = qs.every((q) => gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE));
      if (!ready && performance.now() - t0 < 2000) { setTimeout(poll, 5); return; }
      const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT) as boolean;
      resolve(qs.map((q) => {
        const ok = !disjoint && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE);
        const ns = ok ? (gl.getQueryParameter(q, gl.QUERY_RESULT) as number) : null;
        gl.deleteQuery(q);
        return ns === null ? null : ns / 1e6;
      }));
    };
    poll();
  });
}

export async function time(samples: number): Promise<VariantTiming[]> {
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  const queries = new Map<string, WebGLQuery[]>();
  const timed = await timeInterleaved(gl, variants.map((v) => {
    const qs: WebGLQuery[] = [];
    queries.set(v.id, qs);
    return {
      id: v.id,
      frame: () => {
        const q = ext ? gl.createQuery() : null;
        if (ext && q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
        v.frame();
        if (ext && q) { gl.endQuery(ext.TIME_ELAPSED_EXT); qs.push(q); }
      },
    };
  }), { samples });
  const out: VariantTiming[] = [];
  for (const v of variants) {
    const gpu = ext ? (await collectGpu(ext, queries.get(v.id)!)).slice(3) : [];
    out.push({ id: v.id, net: timed[v.id]!.samples.map((x) => +x.toFixed(4)), gpu });
  }
  return out;
}

export function close(): void {
  renderer.dispose();
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  variants = [];
}
