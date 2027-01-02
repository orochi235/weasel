/**
 * Defect 8 of `docs/superpowers/specs/2026-12-15-drawn-walk-design.md`: a press on a group drawn as one box, on a
 * canvas the page paints and on one a worker does. The page case is the control. Region selects read the same answer.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { createScene } from 'core/scene/scene';
import { asNodeId } from 'core/scene/types';
import { hitTestRect, regionPickOptions } from '../deps/hitTestArea';
import { SceneCanvas } from '../SceneCanvas/SceneCanvas';
import type { FeaturePreset } from '../SceneCanvas/features';
import type { PresetBuildContext } from '../SceneCanvas/presetBuild';

vi.mock('@weasel-js/renderer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/renderer')>()),
  WeaselRenderer: class {
    get dpr(): number { return globalThis.devicePixelRatio || 1; }
    withImageReads<T>(paint: () => T): T { return paint(); }
    render(): void {}
    lastFrameStats() { return { retained: { composited: 0, declined: 0 } }; }
    resize(): void {}
    dispose(): void {}
  },
}));

beforeEach(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = (kind: string) => (kind === 'webgl2' ? { enable: () => {} } : null);
  proto.setPointerCapture = () => {};
  proto.releasePointerCapture = () => {};
  proto.transferControlToOffscreen = () => ({});
});

const box = (width: number) => ({ x: 10, y: 10, width, height: width });
const fill = { paint: { kind: 'solid' as const, color: '#336699' } };

/** A canvas showing a group of 10 px, collapsed below 24, that holds one mark: its pickers and its scene. */
async function mounted(worker?: () => Worker) {
  const scene = createScene<object, 'main', ReturnType<typeof box>>({ systemLayers: [{ id: 'main' }] });
  const g = scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', pose: box(10), data: { background: fill } });
  scene.add({ id: asNodeId('m'), kind: 'mark', layer: 'main', parent: g, pose: { x: 0, y: 0, width: 10, height: 10 }, data: { shape: 'rect', fill } });
  let ctx!: PresetBuildContext;
  const spy: FeaturePreset = { id: 'spy', build: (c) => { ctx = c; return {}; } };
  const painting: { worker: () => Worker } | { worker?: undefined } = worker ? { worker } : {};
  render(
    <SceneCanvas scene={scene as never} width={100} height={100} dpr={1} features={[spy]}
      layers={{ scene: { lod: { collapseBelowPx: 24 } } } as never} {...painting} />,
  );
  await act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));
  return { pick: ctx.pick, scene };
}

const idle = () => ({ postMessage() {}, addEventListener() {}, removeEventListener() {}, terminate() {} }) as unknown as Worker;
const painters: [string, (() => Worker) | undefined][] = [['the page', undefined], ['a worker', idle]];

describe('a region select over a group drawn as its box', () => {
  const area = { x: 12, y: 12, width: 2, height: 2 };

  it.each(painters)('takes the group as one item where %s paints', async (_who, worker) => {
    const { pick, scene } = await mounted(worker);
    const own = { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }) };
    for (const view of [undefined, own]) expect(hitTestRect(scene as never, area, regionPickOptions(view, undefined, pick.lodFor(view)))).toEqual(['g']);
  });

  it.each(painters)('tests every node in full for a view that is not the canvas’s own, where %s paints', async (_who, worker) => {
    const { pick, scene } = await mounted(worker);
    const other = { get: () => ({ x: 0, y: 0, scale: { x: 8, y: 8 } }) };
    expect(pick.lodFor(other)).toBeUndefined();
    expect(hitTestRect(scene as never, area, regionPickOptions(other, undefined, pick.lodFor(other)))).toEqual(['m']);
  });
});

describe('a press on a group drawn as its box', () => {
  it('lands on the group where the page paints', async () => {
    expect((await mounted()).pick.everyIn({ x: 15, y: 15 })).toEqual(['g']);
  });

  it('8: lands on it where a worker paints', async () => {
    expect((await mounted(idle)).pick.everyIn({ x: 15, y: 15 })).toEqual(['g']);
  });
});
