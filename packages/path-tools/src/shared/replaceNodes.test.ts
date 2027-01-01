/** Every command that replaces a node, on a node with a child, an unselected reader, a locked one, and nested. */
import { describe, expect, it } from 'vitest';
import {
  type ActionDeps, ActionDisabledReason, type Action, type ImmediateInvoker, type NodeId,
} from '@weasel-js/routing';
import {
  type AnyNode, asNodeId, createScene, defaultCommitAdapter, PATH_EFFECT_DERIVATIONS, pathEffectNode, pathEffectOf,
  type PathEffect, type RectPose, scenePoseFrame, withPathEffectsRegistry,
} from '@weasel-js/core';
import { pathFromD } from '@weasel-js/geom';
import { solid, solidStroke } from '@weasel-js/paint';
import { joinPathsAction, snipAtCrossingsAction } from '../pathCommands/cutJoin';
import { releaseCompoundAction } from '../pathCommands/releaseCompound';
import { expandPathEffectAction } from '../pathEffects/actions';
import { outlineStrokeAction } from '../outlines/outlineStrokeAction';
import { createSceneOutlinesAdapter } from '../outlines/sceneOutlinesAdapter';

const { Locked, NotApplicable } = ActionDisabledReason;
const ROUGH: PathEffect = { kind: 'roughen', size: 1, detail: 1, seed: 1 };
const HIDING: PathEffect = { ...ROUGH, hideSources: true };
const RED = { paint: solid('#f00') };

function setup() {
  const scene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }], registry: withPathEffectsRegistry(),
  });
  let held: NodeId[] = [];
  const operands = { get: () => held, set: (next: readonly string[]) => { held = next.map(asNodeId); } };
  const commit = defaultCommitAdapter(scene, { getSelection: () => held, setSelection: (ids: readonly NodeId[]) => { held = [...ids]; } });
  const createOutlinesAdapter = createSceneOutlinesAdapter({
    scene: () => scene as never, operands: () => operands as never, poseDescriptor: () => undefined,
    applier: () => ({ applyOps: (ops, label) => { scene.applyBatch(ops, label ?? '', commit); } }),
  });
  const deps = {
    scene, operands, createOutlinesAdapter, applyOps: (ops: never[], label: string) => scene.applyBatch(ops, label, commit),
  } as unknown as ActionDeps;
  const path = (id: string, d: string, pose: Partial<RectPose> = {}, extra: object = {}) => {
    const { data, ...rest } = extra as { data?: object };
    scene.add({
      id: asNodeId(id), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10, ...pose },
      data: { path: pathFromD(d), stroke: solidStroke('#00f', 2), fill: null, ...data }, ...rest,
    } as never);
  };
  const effect = (id: string, data: PathEffect, sources: string[], extra: object = {}) => {
    const made = pathEffectNode(data, sources.map(asNodeId), 'default', PATH_EFFECT_DERIVATIONS);
    const { data: more, ...rest } = extra as { data?: object };
    scene.add({ ...made, id: asNodeId(id), ...rest, data: { ...(made.data as object), ...more } } as never);
    if (data.hideSources) for (const s of sources) scene.setHidden(asNodeId(s), true);
  };
  const node = (id: string) => scene.get(asNodeId(id)) as AnyNode | undefined;
  return {
    scene, path, effect, node,
    world: (id: string) => scenePoseFrame(scene as never).world(asNodeId(id)) as RectPose,
    enabled: (action: Action, ...ids: string[]) => { held = ids.map(asNodeId); return action.enabled!(deps); },
    run: async (action: Action, ...ids: string[]) => {
      held = ids.map(asNodeId);
      (action.invoker as ImmediateInvoker).run(deps);
      await Promise.resolve();
      return held;
    },
  };
}

const LINE = 'M0 0 L10 10';
/** A compound path of two squares filling a 10 by 10 box. */
const TWO = 'M0 0 H4 V10 H0 Z M6 0 H10 V10 H6 Z';

/** Each command, with what makes `it` an operand of it and the rest of its selection. */
const COMMANDS: { name: string; action: Action; add(env: ReturnType<typeof setup>, extra?: object): string[]; single: boolean }[] = [
  {
    name: 'Cut at Crossings', action: snipAtCrossingsAction, single: false,
    add: (env, extra) => { env.path('it', LINE, { x: 20 }, extra); env.path('other', 'M0 10 L10 0', { x: 20 }); return ['it', 'other']; },
  },
  {
    name: 'Join', action: joinPathsAction, single: true,
    add: (env, extra) => { env.path('other', LINE); env.path('it', LINE, { x: 20 }, extra); return ['other', 'it']; },
  },
  {
    name: 'Release Compound Path', action: releaseCompoundAction, single: false,
    add: (env, extra) => { env.path('it', TWO, { x: 20 }, extra); return ['it']; },
  },
  {
    name: 'Expand', action: expandPathEffectAction, single: true,
    add: (env, extra) => { env.path('shape', LINE, { x: 20 }); env.effect('it', ROUGH, ['shape'], extra); return ['it']; },
  },
  {
    name: 'Outline Stroke', action: outlineStrokeAction, single: true,
    add: (env, extra) => { env.path('it', LINE, { x: 20 }, extra); return ['it']; },
  },
];

describe.each(COMMANDS)('$name', ({ action, add, single }) => {
  it("keeps the node's children, where they were drawn and in the paint they had, as one undo step", async () => {
    const env = setup();
    const ids = add(env, { data: { fill: RED } });
    env.path('kid', LINE, { x: 3, y: 4 }, { parent: asNodeId('it'), data: { fill: 'inherit' } });
    const shown = env.world('kid');
    const before = JSON.stringify(env.scene.toJSON());
    expect(env.enabled(action, ...ids)).toBe(true);
    await env.run(action, ...ids);
    expect(env.node('it')).toBeUndefined();
    expect(env.world('kid')).toEqual(shown);
    expect(env.node('kid')!.parent ?? null).toBeNull();
    expect((env.node('kid')!.data as { fill: unknown }).fill).toEqual(RED);
    env.scene.undo();
    expect(JSON.parse(JSON.stringify(env.scene.toJSON()))).toEqual(JSON.parse(before));
  });

  it('points an unselected effect at the one path in its place, or leaves the node whole where there is none', async () => {
    const env = setup();
    const ids = add(env);
    env.effect('reader', HIDING, ['it']);
    const before = JSON.stringify(env.scene.toJSON());
    await env.run(action, ...ids);
    const reader = env.node('reader')!;
    if (single) {
      expect(env.node('it')).toBeUndefined();
      const [source] = reader.dependsOn as NodeId[];
      expect(env.node(source!)).toMatchObject({ hidden: true });
      env.scene.undo();
      expect(JSON.parse(JSON.stringify(env.scene.toJSON()))).toEqual(JSON.parse(before));
    } else {
      expect(reader.dependsOn).toEqual(['it']);
      expect(env.node('it')).toBeDefined();
    }
  });

  it('writes no locked child or reader', async () => {
    for (const locked of ['kid', 'reader']) {
      const env = setup();
      const ids = add(env);
      if (locked === 'kid') env.path('kid', LINE, {}, { parent: asNodeId('it') });
      else env.effect('reader', ROUGH, ['it']);
      env.scene.setLocked(asNodeId(locked), true);
      const alone = action === snipAtCrossingsAction ? true : Locked;
      expect(env.enabled(action, ...ids)).toBe(alone);
      await env.run(action, ...ids);
      expect(env.node('it')).toBeDefined();
      expect(env.node(locked)).toBeDefined();
    }
  });
});

describe('a replaced node inside another', () => {
  it.each([
    ['Release Compound Path', releaseCompoundAction, TWO],
    ['Outline Stroke', outlineStrokeAction, LINE],
  ] as const)('%s puts both sets of paths under the parent that stays, where they were drawn', async (_name, action, d) => {
    const env = setup();
    env.path('below', LINE);
    env.path('outer', d, { x: 20 });
    env.path('inner', d, { x: 5, y: 5 }, { parent: asNodeId('outer') });
    env.path('above', LINE);
    const before = JSON.stringify(env.scene.toJSON());
    const made = await env.run(action, 'outer', 'inner');
    expect(env.scene.roots).toEqual(['below', ...made, 'above']);
    const inner = made.slice(made.length / 2);
    expect(Math.min(...inner.map((id) => env.world(id).x))).toBeCloseTo(action === outlineStrokeAction ? 24.3 : 25, 0);
    env.scene.undo();
    expect(JSON.parse(JSON.stringify(env.scene.toJSON()))).toEqual(JSON.parse(before));
  });

  it('joins a path into its own child, lifted out where it was drawn', async () => {
    const env = setup();
    env.path('outer', LINE, { x: 20 });
    env.path('inner', LINE, { x: 10, y: 10 }, { parent: asNodeId('outer') });
    await env.run(joinPathsAction, 'inner', 'outer');
    expect(env.node('outer')).toBeUndefined();
    expect(env.world('inner')).toMatchObject({ x: 20, y: 0, width: 20, height: 20 });
  });
});

describe('what reads a joined path', () => {
  it('holds the join back where it reads both paths, rather than read one twice', () => {
    const env = setup();
    env.path('a', LINE);
    env.path('b', LINE, { x: 20 });
    env.effect('tween', { kind: 'tween', steps: 1 }, ['a', 'b']);
    expect(env.enabled(joinPathsAction, 'a', 'b')).toBe(NotApplicable);
  });
});

describe('a filled path whose stroke is outlined', () => {
  it('stays whole while an effect reads it, since no effect reads the group it would become', () => {
    const env = setup();
    env.path('it', LINE, {}, { data: { fill: RED } });
    expect(env.enabled(outlineStrokeAction, 'it')).toBe(true);
    env.effect('reader', ROUGH, ['it']);
    expect(env.enabled(outlineStrokeAction, 'it')).toBe(NotApplicable);
  });
});

describe('the sources an expanded effect hid', () => {
  it('disable the expand while one is locked, and go with the effect once it is not', async () => {
    const env = setup();
    env.path('shape', LINE);
    env.effect('it', HIDING, ['shape']);
    env.scene.setLocked(asNodeId('shape'), true);
    expect(env.enabled(expandPathEffectAction, 'it')).toBe(Locked);
    await env.run(expandPathEffectAction, 'it');
    expect(env.node('it')).toBeDefined();
    env.scene.setLocked(asNodeId('shape'), false);
    await env.run(expandPathEffectAction, 'it');
    expect(env.node('shape')).toBeUndefined();
  });

  it('are recorded by an effect re-pointed at the path as they were, through undo', async () => {
    const env = setup();
    env.path('shape', LINE);
    env.effect('it', ROUGH, ['shape']);
    env.effect('reader', { ...HIDING, foundHidden: ['it'] }, ['it']);
    const [made] = await env.run(expandPathEffectAction, 'it');
    expect(env.node('reader')!.dependsOn).toEqual([made]);
    expect(pathEffectOf(env.node('reader')!)!.foundHidden).toEqual([made]);
    env.scene.undo();
    expect(pathEffectOf(env.node('reader')!)!.foundHidden).toEqual(['it']);
  });
});
