/**
 * A real scene with text and a Create Outlines adapter over it, and a real
 * font, for tests of path gestures that convert text: the conversion's slot,
 * selection, and undo entry are scene surgery a stub would let slide.
 */
import { vi, type Mock } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadFontOutlines, registerFontOutlines } from '@weasel-js/font';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { type Path } from '@weasel-js/geom';
import { asNodeId, createScene, defaultCommitAdapter } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { type TextOutlineSource } from '@weasel-js/text';
import { createSceneOutlinesAdapter } from '../../outlines/sceneOutlinesAdapter';

const INTER_TTF = resolve(import.meta.dirname, '../../../../../assets/fonts/inter/inter.ttf');

/** Register the test face, `sm-inter`, its outlines not yet parsed: as a face is before its first use. */
export function registerTestFont(): void {
  _resetFontRegistryForTests();
  _resetFontOutlinesForTests();
  registerFontOutlines('sm-inter', {}, new Uint8Array(readFileSync(INTER_TTF)).buffer);
}

/** Register the test face, `sm-inter`, with its outlines loaded. */
export async function loadTestFont(): Promise<void> {
  registerTestFont();
  await loadFontOutlines('sm-inter');
}

export interface Data extends Partial<TextOutlineSource> { path?: Path }
type Pose = { x: number; y: number; width: number; height: number };

/** 'Hi' at 100px in `family`. */
export const TEXT = (family = 'sm-inter'): Data =>
  ({ text: 'Hi', style: { fontFamily: family, fontSize: 100 }, fill: { paint: { kind: 'solid', color: '#c00' } } });

/** A scene, its outlines adapter, and the deps a path gesture reads; `outlines: false` leaves the adapter out. */
export function outlineScene({ outlines = true } = {}) {
  const scene = createScene<Data, 'default', Pose>({ systemLayers: [{ id: 'default' }] });
  const add = (id: string, data: Data, extra: Record<string, unknown> = {}) =>
    scene.add({ id: asNodeId(id), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 200, height: 120 }, data, ...extra });
  const commit = defaultCommitAdapter(scene, {
    getSelection: () => [...scene.getSelection()],
    setSelection: (ids: readonly NodeId[]) => scene.setSelection(ids),
  });
  const adapter = createSceneOutlinesAdapter({
    scene: () => scene as never,
    operands: () => ({ get: () => scene.getSelection(), set: (ids) => scene.setSelection([...ids]) }),
    applier: () => ({ applyOps: (ops, label) => { scene.applyBatch(ops, label ?? 'Create Outlines', commit); } }),
    poseDescriptor: () => undefined,
  });
  const notices: { warn: Mock } = { warn: vi.fn() };
  const selection = { get: () => scene.getSelection(), set: (ids: readonly string[]) => scene.setSelection(ids.map(asNodeId)) };
  const deps = {
    scene, selection, operands: selection, history: scene.history, notices,
    view: { get: () => ({ scale: { x: 1, y: 1 } }) },
    ...(outlines ? { createOutlinesAdapter: adapter } : {}),
  } as never;
  return { scene, add, deps, notices, adapter };
}

