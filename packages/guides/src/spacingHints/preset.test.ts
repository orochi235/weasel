import { describe, expect, it } from 'vitest';
import {
  createScene, createSnapOutcomeStore, type CanvasExtensionApi, type PresetBuildContext, type SurfaceContribution,
  type AnyScene,
} from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import { createSpacingHintsPreset, type SpacingHintsOptions } from './preset';
import { expectNear, moveBy } from '../sources/testing/session';

type Pose = { x: number; y: number; width: number; height: number };

function fixture(opts?: SpacingHintsOptions) {
  const scene = createScene<object, 'default', Pose>({ systemLayers: [{ id: 'default', visible: true, locked: false }] });
  const rect = (x: number) => scene.add({ kind: 'mark', layer: 'default', pose: { x, y: 0, width: 10, height: 10 }, data: {} });
  const a = rect(0);
  const b = rect(30);
  const moving = rect(62);
  const preset = createSpacingHintsPreset(opts);
  const contributions = (preset.build?.({} as PresetBuildContext).contributions ?? []) as SurfaceContribution[];
  return { scene, a, b, moving, preset, contributions };
}

describe('createSpacingHintsPreset', () => {
  it('snaps a moved shape to the spacing between its siblings and marks the equal gaps in its color', () => {
    const { scene, moving, preset } = fixture({ color: '#e0397f' });
    const out = moveBy({
      sources: preset.snapSources!, ids: [moving], scene: scene as unknown as AnyScene,
    }).by(0, 0);
    // Its gap to the middle shape is 22; the gap beside it is 20, within reach.
    expectNear(out.point, { x: -2, y: 0 });
    expect(out.marks.map((m) => [m.kind, m.color])).toEqual([['gap', '#e0397f'], ['gap', '#e0397f']]);
  });

  it('brings spacing by default, alignment when asked, and neither when both are off', () => {
    expect(fixture().preset.snapSources!.map((s) => s.id)).toEqual(['spacing']);
    expect(fixture({ align: true }).preset.snapSources!.map((s) => s.id)).toEqual(['spacing', 'alignment']);
    expect(fixture({ spacing: false, align: false }).preset.snapSources).toEqual([]);
    expect(fixture().preset.moveBehaviors).toBeUndefined();
  });

  it('names its sources after its own id when given one, so two presets can share a canvas', () => {
    expect(fixture({ id: 'hints', align: true }).preset.snapSources!.map((s) => s.id)).toEqual(['hints.spacing', 'hints.alignment']);
  });

  it('names its readout after its own id when given one, so two presets share a canvas without colliding', () => {
    const ids = (opts: SpacingHintsOptions) => fixture(opts).contributions.flatMap((c) => [c.id, ...(c.actions ?? []).map((a) => a.id)]);
    expect(ids({ id: 'a' })).toEqual(['a.readout', 'a.readout.measure']);
    expect(ids({ id: 'a', readout: { id: 'mine' } })).toEqual(['mine', 'mine.measure']);
  });

  it('gives its sources its reachPx', () => {
    expect(fixture({ align: true, reachPx: 12 }).preset.snapSources!.map((s) => s.reachPx)).toEqual([12, 12]);
    expect(fixture().preset.snapSources![0].reachPx).toBeUndefined();
  });

  it('brings the Alt-hover distance readout unless told not to', () => {
    expect(fixture().contributions.map((c) => c.id)).toEqual(['distanceReadout']);
    expect(fixture({ readout: false }).contributions).toEqual([]);
  });

  it('builds a readout of its own for each canvas it runs on', () => {
    const { preset, scene, a, b } = fixture();
    expect(preset.contributions).toBeUndefined();
    const readoutOf = () => preset.build!({} as PresetBuildContext).contributions![0]!;
    const [onA, onB] = [readoutOf(), readoutOf()];
    expect(onA).not.toBe(onB);
    const mount = (c: SurfaceContribution) => c.attach!({ element: document.createElement('div') } as unknown as CanvasExtensionApi, {} as never) as () => void;
    const detachA = mount(onA);
    mount(onB);
    const [storeA, storeB] = [createSnapOutcomeStore(), createSnapOutcomeStore()];
    const show = (c: SurfaceContribution, store: typeof storeA) => (c.actions![0].invoker as { run: (d: ActionDeps, p: unknown) => void }).run({
      scene, snapReadout: { store }, selection: { get: () => [a] }, nodeAtPoint: () => b,
    } as unknown as ActionDeps, { show: true, world: { x: 35, y: 5 } });
    show(onA, storeA);
    show(onB, storeB);
    detachA();
    expect(storeA.get()).toEqual([]);
    expect(storeB.get().length).toBeGreaterThan(0);
  });

  it('colors the Alt-hover readout with its color', () => {
    const { contributions, scene, a, b } = fixture({ color: '#e0397f' });
    const readout = contributions.find((c) => c.id === 'distanceReadout')!;
    const store = createSnapOutcomeStore();
    const run = (readout.actions![0].invoker as { run: (d: ActionDeps, p: unknown) => void }).run;
    run({
      scene, snapReadout: { store }, selection: { get: () => [a] }, nodeAtPoint: () => b,
    } as unknown as ActionDeps, { show: true, world: { x: 35, y: 5 } });
    expect(store.get().length).toBeGreaterThan(0);
    expect(store.get().every((m) => m.color === '#e0397f')).toBe(true);
  });

  it('gives its filter to the Alt-hover readout, which measures nothing to a node it refuses', () => {
    const { contributions, scene, a, b } = fixture({ filter: (node) => node.id !== b });
    const readout = contributions.find((c) => c.id === 'distanceReadout')!;
    const store = createSnapOutcomeStore();
    const run = (readout.actions![0].invoker as { run: (d: ActionDeps, p: unknown) => void }).run;
    run({
      scene, snapReadout: { store }, selection: { get: () => [a] }, nodeAtPoint: () => b,
    } as unknown as ActionDeps, { show: true, world: { x: 35, y: 5 } });
    expect(store.get()).toEqual([]);
  });

  it('gives its filter to both sources', () => {
    const { scene, moving, preset } = fixture({ align: true, filter: () => false });
    const out = moveBy({
      sources: preset.snapSources!, ids: [moving], scene: scene as unknown as AnyScene,
    }).by(0, 0);
    expect(out).toMatchObject({ point: { x: 0, y: 0 }, marks: [] });
  });
});
