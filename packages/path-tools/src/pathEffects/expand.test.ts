import { describe, expect, it } from 'vitest';
import { rectPath } from '@weasel-js/geom';
import { type ActionDeps, ActionDisabledReason, type ImmediateInvoker } from '@weasel-js/routing';
import { type AnyNode, asNodeId, createScene, PATH_EFFECT_DERIVATIONS, pathEffectNode, type PathEffect, pathFromParts, type RectPose, withPathEffectsRegistry } from '@weasel-js/core';
import { expandPathEffectAction } from './actions';

const RED = { paint: { kind: 'solid', color: '#f00' } } as const;
const ROUGH: PathEffect = { kind: 'roughen', size: 1, detail: 1, seed: 1 };
const PEN = { paint: { kind: 'solid', color: '#00f' }, width: 3 };

const box = (id: string, x: number, data: object = {}) => ({
  id: asNodeId(id), kind: 'mark' as const, layer: 'default' as const, pose: { x, y: 0, width: 20, height: 20 },
  data: { path: rectPath(0, 0, 20, 20), fill: RED, ...data },
});

function setup() {
  const scene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }], registry: withPathEffectsRegistry(), initial: [box('a', 0), box('b', 100)],
  });
  let held: string[] = [];
  const deps = { scene, operands: { get: () => held, set: (next: string[]) => { held = next; } } } as unknown as ActionDeps;
  /** Adds an effect over `sources`, hiding them as its action does when it says so. */
  const effect = (id: string, data: PathEffect, sources: string[], extra: object = {}) => {
    const node = pathEffectNode(data, sources.map(asNodeId), 'default', PATH_EFFECT_DERIVATIONS);
    scene.add({ ...node, id: asNodeId(id), ...extra } as never);
    if (data.hideSources) for (const s of sources) scene.setHidden(asNodeId(s), true);
  };
  return {
    scene, effect,
    enabled: (...ids: string[]) => { held = ids; return expandPathEffectAction.enabled!(deps); },
    expand: (...ids: string[]) => { held = ids; (expandPathEffectAction.invoker as ImmediateInvoker).run(deps); return held; },
    node: (id: string) => scene.get(asNodeId(id)) as AnyNode | undefined,
  };
}

describe('Expand to Paths', () => {
  it('takes mutually dependent hidden source groups when it replaces their effect', () => {
    const { scene, effect, expand, node } = setup();
    const pose = { x: 0, y: 0, width: 20, height: 20 };
    const a = scene.add({ kind: 'group', id: asNodeId('group-a'), layer: 'default', pose, data: {} });
    const b = scene.add({ kind: 'group', id: asNodeId('group-b'), layer: 'default', pose, data: {} });
    scene.add({ ...box('reader-a', 0), parent: a, dependsOn: [b] });
    scene.add({ ...box('reader-b', 50), parent: b, dependsOn: [a] });
    const spec = { kind: 'tween', steps: 1, hideSources: true } as const;
    effect('fx', spec, [a, b], {
      derivePath: () => pathFromParts([{ path: rectPath(0, 0, 20, 20), fill: RED, stroke: null }]),
    });
    expect(expand('fx')).toHaveLength(1);
    expect(node('fx')).toBeUndefined();
    expect(scene.get(a)).toBeUndefined();
    expect(scene.get(b)).toBeUndefined();
    scene.undo();
    expect(scene.get(a)).toBeDefined();
    expect(scene.get(b)).toBeDefined();
  });

  it('paints a part that inherits, through an effect that inherits, as the group around it does', () => {
    const { scene, effect, expand, node } = setup();
    scene.add({ id: asNodeId('g'), kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 20, height: 20 }, data: { fill: RED, stroke: PEN } });
    const part = { path: rectPath(0, 0, 5, 5), fill: 'inherit', stroke: 'inherit' } as const;
    effect('fx', ROUGH, ['a'], {
      parent: asNodeId('g'), data: { pathEffect: ROUGH, fill: 'inherit', stroke: 'inherit' }, derivePath: () => pathFromParts([part]),
    });
    const [made] = expand('fx');
    expect(node(made!)!.data).toMatchObject({ fill: RED, stroke: PEN });
  });

  it('leaves an effect that shows nothing, and the sources it hides, as they are', () => {
    const { scene, effect, expand, enabled, node } = setup();
    effect('none', { kind: 'repeatAlong', count: 0, hideSources: true }, ['a', 'b']);
    expect(enabled('none')).toBe(ActionDisabledReason.NotApplicable);
    const before = JSON.stringify(scene.toJSON());
    expand('none');
    expect(JSON.stringify(scene.toJSON())).toBe(before);
    effect('fx', ROUGH, ['a']);
    expect(enabled('none', 'fx')).toBe(true);
    expand('none', 'fx');
    expect(node('fx')).toBeUndefined();
    expect(node('none')).toBeDefined();
  });
});
