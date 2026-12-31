/**
 * The layer op kinds address a layer by id, as the node ones address a node:
 * a replay onto a scene whose stack has drifted takes out the layer it names
 * or throws, and never one that happens to sit where the payload says.
 */
import { describe, expect, it } from 'vitest';
import { createScene } from '../scene';
import { revertName } from './opTable';

type L = 'main' | 'x' | 'y';
const make = () => createScene<unknown, L>({ systemLayers: [{ id: 'main' }] });
const ids = (s: ReturnType<typeof make>) => s.layers.map((l) => l.id);
const userRecord = (id: L) => ({ kind: 'user', id, name: id, visible: true, locked: false });

describe('layer ops replayed onto a drifted stack', () => {
  it('kit:removeLayer takes out the layer it names, wherever it sits', () => {
    const s = make();
    s.addLayer({ id: 'y', name: 'y' });
    s.addLayer({ id: 'x', name: 'x' });
    // Recorded where the stack was [main, x, y]: x at 1.
    s.replay([{ name: 'kit:removeLayer', args: { record: userRecord('x'), index: 1 } }]);
    expect(ids(s)).toEqual(['main', 'y']);
  });

  it('kit:removeLayer throws for a layer the scene does not hold', () => {
    const s = make();
    s.addLayer({ id: 'y', name: 'y' });
    expect(() => s.replay([{ name: 'kit:removeLayer', args: { record: userRecord('x'), index: 1 } }])).toThrow(/unknown layer "x"/);
    expect(ids(s)).toEqual(['main', 'y']);
  });

  it('kit:addLayer throws on a layer id the scene already holds', () => {
    const s = make();
    s.addLayer({ id: 'x', name: 'x' });
    expect(() => s.replay([{ name: 'kit:addLayer', args: { record: userRecord('x'), index: 0 } }])).toThrow(/duplicate layer id "x"/);
    expect(ids(s)).toEqual(['main', 'x']);
  });

  it('kit:removeLayer throws for a layer a node still sits on', () => {
    const s = make();
    s.addLayer({ id: 'x', name: 'x' });
    const id = s.add({ kind: 'mark', layer: 'x', pose: { x: 0, y: 0, width: 1, height: 1 }, data: null });
    expect(() => s.replay([{ name: 'kit:removeLayer', args: { record: userRecord('x'), index: 1 } }])).toThrow(/while node/);
    expect(ids(s)).toEqual(['main', 'x']);
    expect(s.get(id)?.layer).toBe('x');
  });

  it("kit:moveLayer's undo throws where it would put a child's layer below its parent's", () => {
    const s = make();
    s.addLayer({ id: 'x', name: 'x' });
    const pose = { x: 0, y: 0, width: 1, height: 1 };
    const parent = s.add({ kind: 'group', layer: 'main', pose, data: null });
    s.add({ kind: 'mark', layer: 'x', pose, data: null, parent });
    expect(() => s.replay([{ name: revertName('kit:moveLayer'), args: { layer: 'x', from: 0, to: 1 } }])).toThrow(/below its parent/);
    expect(ids(s)).toEqual(['main', 'x']);
  });

  it("kit:removeLayer's undo throws on a layer id the scene already holds", () => {
    const s = make();
    s.addLayer({ id: 'x', name: 'x' });
    expect(() => s.replay([{ name: revertName('kit:removeLayer'), args: { record: userRecord('x'), index: 0 } }])).toThrow(/duplicate layer id "x"/);
    expect(ids(s)).toEqual(['main', 'x']);
  });

  it("kit:setLayer's undo throws for a layer the scene does not hold", () => {
    const s = make();
    const id = s.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: null });
    expect(() => s.replay([{ name: revertName('kit:setLayer'), args: { id, from: 'x', to: 'main' } }])).toThrow(/"x"/);
    expect(s.get(id)?.layer).toBe('main');
  });

  it('undoing kit:addLayer takes out the layer it added after another moved in front of it', () => {
    const s = make();
    s.addLayer({ id: 'x', name: 'x' });
    s.untracked(() => s.addLayer({ id: 'y', name: 'y', index: 1 }));
    expect(ids(s)).toEqual(['main', 'y', 'x']);
    s.undo();
    expect(ids(s)).toEqual(['main', 'y']);
  });
});

describe('layer parallax ownership', () => {
  // The scene keeps a copy of the options it is handed, read by name, so the caller's object stays theirs.
  it('keeps a write into options handed to setLayerParallax from reaching the layer', () => {
    const s = make();
    const opts = { pan: 0.5 };
    s.setLayerParallax('main', opts);
    opts.pan = 2;
    expect(s.layers[0].parallax).toEqual({ pan: 0.5 });
    expect(() => { (s.layers[0].parallax as { pan: number }).pan = 3; }).toThrow(TypeError);
  });

  it('keeps a write into options handed to addLayer or a system layer from reaching the layer', () => {
    const declared = { pan: 0.2 };
    const s = createScene<unknown, L>({ systemLayers: [{ id: 'main', parallax: declared }] });
    declared.pan = 2;
    expect(s.layers[0].parallax).toEqual({ pan: 0.2 });
    const added = { pan: 1.3 };
    s.addLayer({ id: 'x', name: 'x', parallax: added });
    added.pan = 2;
    expect(s.layers[1].parallax).toEqual({ pan: 1.3 });
  });
});
