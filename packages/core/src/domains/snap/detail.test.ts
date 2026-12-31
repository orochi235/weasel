import { describe, expect, it } from 'vitest';
import { createLodState } from 'canvas/lod/lodState';
import { createScene } from 'core/scene/scene';
import { asNodeId, type RectPose } from 'core/scene/types';
import type { AnyScene } from 'core/scene/anyScene';
import { pathSnapSource } from 'domains/paths/pathSnap/pathSnapSource';
import { snapDetail } from './detail';
import { rotationSnapSource } from './rotationSource';
import { createSnapSession2d } from './sceneSession2d';

const FREE = { suspend: false, constrain: false };
const fill = { paint: { kind: 'solid' as const, color: 'red' } };

/** A group holding a rect turned 0.3 rad, and a lone rect. */
function sceneOf(): AnyScene {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const pose = { x: 0, y: 0, width: 10, height: 10 };
  scene.add({ id: asNodeId('g'), kind: 'group', layer: 'main', pose, data: {} });
  scene.add({ id: asNodeId('in'), kind: 'mark', layer: 'main', parent: asNodeId('g'), pose: { ...pose, rotation: 0.3 }, data: { shape: 'rect', fill } });
  scene.add({ id: asNodeId('lone'), kind: 'mark', layer: 'main', pose: { ...pose, x: 100 }, data: { shape: 'rect', fill } });
  return scene as unknown as AnyScene;
}

/** A view's record of drawing `rungs`. */
function drew(rungs: Record<string, string>) {
  const state = createLodState();
  const rec = state.begin('scene');
  for (const [id, rung] of Object.entries(rungs)) rec.record(id, { rung, skip: rung !== 'full' });
  rec.end();
  return state;
}

describe('snapDetail', () => {
  it('reads the view layer gate even before the view records LOD', () => {
    const scene = sceneOf();
    let shown = false;
    const inputs = { scene, layerIsPainted: () => shown };
    expect(snapDetail(inputs).drawnAs?.('lone')).toBeNull();
    shown = true;
    expect(snapDetail(inputs).drawnAs?.('lone')).toBe('full');
  });

  it('says how a view draws a node, and null for one it does not', () => {
    const at = (rungs: Record<string, string>) => {
      const { drawnAs } = snapDetail({ scene: sceneOf(), lod: () => drew(rungs) });
      return ['g', 'in', 'lone'].map((id) => drawnAs!(id));
    };
    expect(at({})).toEqual(['full', 'full', 'full']);
    expect(at({ g: 'box', lone: 'none' })).toEqual(['box', null, null]);
  });

  it('answers nothing for a host that says nothing of it', () => {
    expect(snapDetail({ scene: sceneOf() })).toEqual({});
  });

  it('moves its generation with every change of rung, and never holds it for a record that cannot say', () => {
    const state = drew({ g: 'box' });
    const at = () => snapDetail({ scene: sceneOf(), lod: () => state }).drawnGeneration;
    const before = at();
    expect(at()).toBe(before);
    const rec = state.begin('scene');
    rec.record('g', { rung: 'full', skip: false });
    rec.end();
    expect(at()).not.toBe(before);
    expect(snapDetail({ scene: sceneOf(), lod: () => ({ ...state, generation: undefined }) }).drawnGeneration).toBeNaN();
  });
});

describe('the kit’s sources', () => {
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };

  it('offer the anchors of a path the view draws, not of one drawn as its box', () => {
    const held = (rungs: Record<string, string>) => createSnapSession2d({
      scene: sceneOf(), view, sources: [pathSnapSource({ only: ['anchor'] })], gesture: 'point', press: { x: 0, y: 0 }, lod: drew(rungs),
    }).at({ x: 101, y: 1 }, FREE).held;
    expect([{}, { lone: 'full' }, { lone: 'box' }, { lone: 'none' }].map((r) => held(r as Record<string, string>))).toEqual([true, true, false, false]);
  });

  it('offer the angle of a node the view draws', () => {
    const at = (rungs: Record<string, string>) => createSnapSession2d({
      scene: sceneOf(), view, sources: [rotationSnapSource()], gesture: 'rotate', ids: ['lone'], press: { x: 200, y: 0 }, pivot: { x: 0, y: 0 }, lod: drew(rungs),
    }).angle(0.31, FREE).theta;
    expect(at({})).toBeCloseTo(0.3, 9);
    expect(at({ g: 'box' })).toBe(0.31);
  });
});
