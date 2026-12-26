import { describe, expect, it } from 'vitest';
import { loadTestFont } from '../shared/testing/outlineScene';
import { registerFontOutlines, type OutlineFace } from '@weasel-js/font';
import { loadTextOutlines } from '@weasel-js/text';
import { rectPath } from '@weasel-js/geom';
import { ActionDisabledReason, type ImmediateInvoker, type InvocationCtx } from '@weasel-js/routing';
import { createScene, type NodeId, pathEffectOf, type RectPose, type Scene, withPathEffectsRegistry } from '@weasel-js/core';
import { bendAlongAction, editPathEffectAction, expandPathEffectAction, repeatAlongAction, textAlongAction, tweenAction } from './actions';
import { releasePathEffectAction, setEffectPathAction } from './retarget';
import { pathEffectSettingsParams, readPathEffectSettings } from './settingsForm';
import { withTextPainter } from '@weasel-js/text-tools/testing/textPainter';
import { clipboardCutAction, deleteAction } from '@weasel-js/editing';

withTextPainter();

type TestScene = Scene<unknown, 'default', RectPose>;

const line = (id: string, y: number) => ({
  id: id as NodeId,
  kind: 'mark' as const,
  layer: 'default' as const,
  pose: { x: 0, y, width: 200, height: 0 },
  data: { path: { kind: 'polygon', commands: new Uint8Array([0, 1]), coords: new Float32Array([0, 0, 200, 0]), fillRule: 'nonzero' }, stroke: { paint: { color: '#000' }, width: 1 } },
});

const text = (id: string) => ({
  id: id as NodeId,
  kind: 'mark' as const,
  layer: 'default' as const,
  pose: { x: 0, y: 0, width: 100, height: 20 },
  data: { text: 'Hi', style: { fontFamily: 'sm-inter', fontSize: 16 } },
});

const box = (id: string) => ({
  id: id as NodeId,
  kind: 'mark' as const,
  layer: 'default' as const,
  pose: { x: 0, y: 0, width: 20, height: 20 },
  data: { path: rectPath(0, 0, 20, 20), fill: { paint: { color: '#f00' } } },
});

/** Back to front: `p`, `t`, `q`, `t2`, `r`, `s`. */
function setup(selected: string[]) {
  const scene: TestScene = createScene<unknown, 'default', RectPose>({
    systemLayers: [{ id: 'default' }],
    registry: withPathEffectsRegistry(),
    initial: [line('p', 100), text('t'), line('q', 200), text('t2'), box('r'), box('s')],
  });
  let current = selected;
  const selection = { get: () => current, set: (next: string[]) => { current = next; } };
  const deps = { scene, operands: selection } as unknown as InvocationCtx['deps'];
  return { scene, deps, select: (ids: string[]) => { current = ids; }, selected: () => current };
}

const run = (action: { invoker?: unknown }, deps: InvocationCtx['deps'], params?: Record<string, unknown>) =>
  (action.invoker as ImmediateInvoker).run(deps, params);

const hidden = (scene: TestScene, id: string) => scene.isHidden(id as NodeId);

/** A text-along node of `t` on `p`, made from a selection of path then text. */
function textAlong() {
  const env = setup(['p', 't']);
  run(textAlongAction, env.deps);
  return { ...env, fx: env.selected()[0]! };
}

describe('Text Along Path', () => {
  it('orders text first and hides both', () => {
    const { scene, fx } = textAlong();
    const node = scene.get(fx as NodeId)!;
    expect(pathEffectOf(node)).toMatchObject({ kind: 'textAlong', hideSources: true });
    expect(node.dependsOn).toEqual(['t', 'p']);
    // Above the upper source.
    expect(scene.roots.indexOf(fx as NodeId)).toBe(2);
    expect(hidden(scene, 't')).toBe(true);
    expect(hidden(scene, 'p')).toBe(true);
    scene.undo();
    expect(scene.get(fx as NodeId)).toBeUndefined();
    expect(hidden(scene, 't')).toBe(false);
    expect(hidden(scene, 'p')).toBe(false);
  });

  it('needs one text and one non-text leaf', () => {
    expect(textAlongAction.enabled!(setup(['r', 's']).deps)).not.toBe(true);
    expect(textAlongAction.enabled!(setup(['t', 't2']).deps)).not.toBe(true);
    expect(textAlongAction.enabled!(setup(['t', 'p', 'q']).deps)).not.toBe(true);
    expect(textAlongAction.enabled!(setup(['t', 'p']).deps)).toBe(true);
  });

  it('binds Alt+Shift+X, which no browser takes', () => {
    expect(textAlongAction.defaultBinding).toMatchObject([{ spec: { key: 'x', code: 'KeyX', mods: { alt: true, shift: true } } }]);
  });
});

describe('Release', () => {
  it('deletes the effect and shows its sources', () => {
    const { scene, deps, selected, fx } = textAlong();
    expect(releasePathEffectAction.enabled!(deps)).toBe(true);
    run(releasePathEffectAction, deps);
    expect(scene.get(fx as NodeId)).toBeUndefined();
    expect(hidden(scene, 't')).toBe(false);
    expect(hidden(scene, 'p')).toBe(false);
    expect(selected()).toEqual(['t', 'p']);
    scene.undo();
    expect(scene.get(fx as NodeId)).toBeDefined();
    expect(hidden(scene, 't')).toBe(true);
    expect(hidden(scene, 'p')).toBe(true);
  });

  it('takes the hidden sources of an effect it deletes along the way', () => {
    const { scene, deps, select, selected } = setup(['r', 'p']);
    run(bendAlongAction, deps);
    const bend = selected()[0]!;
    select(['t', bend]);
    run(textAlongAction, deps);
    const fx = selected()[0]!;
    expect(hidden(scene, bend)).toBe(true);
    select([bend]);
    run(releasePathEffectAction, deps);
    expect(scene.get(bend as NodeId)).toBeUndefined();
    expect(scene.get(fx as NodeId)).toBeUndefined();
    expect(scene.get('t' as NodeId)).toBeUndefined();
    expect(selected()).toEqual(['r', 'p']);
    scene.undo();
    expect(scene.get(fx as NodeId)).toBeDefined();
    expect(hidden(scene, 't')).toBe(true);
    expect(hidden(scene, bend)).toBe(true);
  });

  it('shows and keeps a source of the released effect that an effect deleted along the way also hid', () => {
    const { scene, deps, select, selected } = setup(['r', 'p']);
    run(bendAlongAction, deps, { hideSources: true });
    const bend = selected()[0]!;
    select([bend, 'p']);
    run(bendAlongAction, deps, { hideSources: true });
    const second = selected()[0]!;
    expect(second).not.toBe(bend);
    expect(hidden(scene, 'p')).toBe(true);
    expect(hidden(scene, bend)).toBe(true);
    select([bend]);
    run(releasePathEffectAction, deps);
    expect(scene.get(bend as NodeId)).toBeUndefined();
    expect(scene.get(second as NodeId)).toBeUndefined();
    expect(scene.get('p' as NodeId)).toBeDefined();
    expect(hidden(scene, 'p')).toBe(false);
    expect(hidden(scene, 'r')).toBe(false);
    expect(selected()).toEqual(['r', 'p']);
    scene.undo();
    expect(scene.get(second as NodeId)).toBeDefined();
    expect(hidden(scene, 'p')).toBe(true);
    expect(hidden(scene, bend)).toBe(true);
  });

  it('keeps a source hidden that another effect still hides', () => {
    const { scene, deps, select, fx } = textAlong();
    select(['t2', 'p']);
    run(textAlongAction, deps);
    select([fx]);
    run(releasePathEffectAction, deps);
    expect(hidden(scene, 't')).toBe(false);
    expect(hidden(scene, 'p')).toBe(true);
  });
});

describe('Set Path', () => {
  it('moves the hidden flag to the new path', () => {
    const { scene, deps, select, selected, fx } = textAlong();
    select(['q', fx]);
    expect(setEffectPathAction.enabled!(deps)).toBe(true);
    run(setEffectPathAction, deps);
    expect(scene.get(fx as NodeId)!.dependsOn).toEqual(['t', 'q']);
    expect(hidden(scene, 'p')).toBe(false);
    expect(hidden(scene, 'q')).toBe(true);
    expect(selected()).toEqual([fx]);
    scene.undo();
    expect(scene.get(fx as NodeId)!.dependsOn).toEqual(['t', 'p']);
    expect(hidden(scene, 'p')).toBe(true);
    expect(hidden(scene, 'q')).toBe(false);
  });

  it('retargets a bend without touching what it shows', () => {
    const { scene, deps, select, selected } = setup(['r', 'p']);
    run(bendAlongAction, deps);
    const fx = selected()[0]!;
    select([fx, 'q']);
    run(setEffectPathAction, deps);
    expect(scene.get(fx as NodeId)!.dependsOn).toEqual(['r', 'q']);
    expect(hidden(scene, 'p')).toBe(false);
    expect(hidden(scene, 'q')).toBe(false);
  });

  it('is disabled for a path with no length to lay along', () => {
    const { scene, deps, select, fx } = textAlong();
    scene.add({
      ...line('dot', 0),
      pose: { x: 10, y: 10, width: 0, height: 0 },
      data: { path: { kind: 'polygon', commands: new Uint8Array([0, 1]), coords: new Float32Array([0, 0, 0, 0]), fillRule: 'nonzero' } },
    } as never);
    select([fx, 'dot']);
    expect(setEffectPathAction.enabled!(deps)).toBe(ActionDisabledReason.NotApplicable);
  });

  it('is disabled where the path derives from the effect, or is already its source', () => {
    const { deps, select, selected, fx } = textAlong();
    select([fx, 'r']);
    run(bendAlongAction, deps);
    const bend = selected()[0]!;
    select([fx, bend]);
    expect(setEffectPathAction.enabled!(deps)).not.toBe(true);
    select([fx, 't']);
    expect(setEffectPathAction.enabled!(deps)).not.toBe(true);
  });

  it('refuses a text as the path of a text along a path', () => {
    const { deps, select, fx } = textAlong();
    select([fx, 't2']);
    expect(setEffectPathAction.enabled!(deps)).not.toBe(true);
  });
});

describe('removing an effect that hides its sources', () => {
  it('Expand to Paths takes hidden sources with it', async () => {
    await loadTestFont();
    const { scene, deps, fx } = textAlong();
    run(expandPathEffectAction, deps);
    expect(scene.get(fx as NodeId)).toBeUndefined();
    expect(scene.get('t' as NodeId)).toBeUndefined();
    expect(scene.get('p' as NodeId)).toBeUndefined();
    scene.undo();
    expect(scene.get(fx as NodeId)).toBeDefined();
    expect(scene.roots).toEqual(['p', 't', fx, 'q', 't2', 'r', 's']);
    expect(hidden(scene, 't')).toBe(true);
  });

  it('Delete takes hidden sources with it, as one undo step', () => {
    const { scene, deps, fx } = textAlong();
    run(deleteAction, deps);
    expect(scene.get(fx as NodeId)).toBeUndefined();
    expect(scene.get('t' as NodeId)).toBeUndefined();
    expect(scene.get('p' as NodeId)).toBeUndefined();
    scene.undo();
    expect(scene.roots).toEqual(['p', 't', fx, 'q', 't2', 'r', 's']);
  });

  it('Cut takes hidden sources with it', () => {
    const { scene, deps, fx } = textAlong();
    const withClipboard = { ...deps, clipboard: { copy: () => true } } as unknown as InvocationCtx['deps'];
    run(clipboardCutAction, withClipboard);
    expect(scene.get(fx as NodeId)).toBeUndefined();
    expect(scene.get('t' as NodeId)).toBeUndefined();
    expect(scene.get('p' as NodeId)).toBeUndefined();
  });

  it('an effect without hideSources leaves its sources', () => {
    const { scene, deps, selected } = setup(['r', 'p']);
    run(bendAlongAction, deps);
    expect(selected()).toHaveLength(1);
    run(deleteAction, deps);
    expect(scene.get('r' as NodeId)).toBeDefined();
    expect(scene.get('p' as NodeId)).toBeDefined();
  });
});

describe('hideSources on create', () => {
  it.each([
    ['Bend Along', bendAlongAction],
    ['Repeat Along', repeatAlongAction],
  ])('%s hides its sources when its params ask', (_, action) => {
    const { scene, deps, selected } = setup(['r', 'p']);
    run(action, deps, { hideSources: true });
    expect(pathEffectOf(scene.get(selected()[0] as NodeId)!)).toMatchObject({ hideSources: true });
    expect(hidden(scene, 'r')).toBe(true);
    expect(hidden(scene, 'p')).toBe(true);
  });

  it('Text Along Path leaves its sources shown when its params say not to hide them', () => {
    const { scene, deps, selected } = setup(['p', 't']);
    run(textAlongAction, deps, { hideSources: false });
    expect(pathEffectOf(scene.get(selected()[0] as NodeId)!)?.hideSources).toBeUndefined();
    expect(hidden(scene, 't')).toBe(false);
    expect(hidden(scene, 'p')).toBe(false);
  });

  it('is not an edit setting, which would leave the hidden flags out of step', () => {
    const { scene, deps, fx } = textAlong();
    run(editPathEffectAction, deps, { hideSources: false });
    expect(pathEffectOf(scene.get(fx as NodeId)!)).toMatchObject({ hideSources: true });
  });
});

describe('an empty text as the path', () => {
  it('makes no bend or repeat, and is no path to set', () => {
    const { scene, deps, select, selected } = setup(['r', 't2']);
    scene.update('t2' as NodeId, { data: { text: '', style: { fontSize: 16 } } });
    const count = scene.roots.length;
    for (const action of [bendAlongAction, repeatAlongAction]) {
      expect(action.enabled!(deps)).toBe(ActionDisabledReason.NotApplicable);
      run(action, deps);
    }
    expect(scene.roots).toHaveLength(count);
    select(['r', 't']);
    run(bendAlongAction, deps);
    const [fx] = selected();
    select([fx!, 't2']);
    expect(setEffectPathAction.enabled!(deps)).toBe(ActionDisabledReason.NotApplicable);
    select([fx!, 'q']);
    expect(setEffectPathAction.enabled!(deps)).toBe(true);
  });
});

describe('a source hidden before its effect was made', () => {
  /** A text-along node of `t` on `p`, with `p` hidden beforehand. */
  function onHiddenPath() {
    const env = setup(['p', 't']);
    env.scene.setHidden('p' as NodeId, true);
    run(textAlongAction, env.deps);
    return { ...env, fx: env.selected()[0]! };
  }

  it('stays hidden on Release', () => {
    const { scene, deps } = onHiddenPath();
    run(releasePathEffectAction, deps);
    expect(hidden(scene, 't')).toBe(false);
    expect(hidden(scene, 'p')).toBe(true);
  });

  it('stays on Expand and Delete', async () => {
    await loadTestFont();
    for (const action of [expandPathEffectAction, deleteAction]) {
      const { scene, deps } = onHiddenPath();
      run(action, deps);
      expect(scene.get('t' as NodeId)).toBeUndefined();
      expect(scene.get('p' as NodeId)).toBeDefined();
    }
  });

  it('stays hidden when Set Path moves off it, and the path moved to is shown on Release', () => {
    const { scene, deps, select, fx } = onHiddenPath();
    select(['q', fx]);
    run(setEffectPathAction, deps);
    expect(hidden(scene, 'p')).toBe(true);
    expect(hidden(scene, 'q')).toBe(true);
    select([fx]);
    run(releasePathEffectAction, deps);
    expect(hidden(scene, 'p')).toBe(true);
    expect(hidden(scene, 'q')).toBe(false);
  });

  it('counts as hidden by the second of two effects when the first hid it', () => {
    const { scene, deps, select, selected, fx } = textAlong();
    select(['t2', 'p']);
    run(textAlongAction, deps);
    const second = selected()[0]!;
    select([fx]);
    run(releasePathEffectAction, deps);
    expect(hidden(scene, 'p')).toBe(true);
    select([second]);
    run(releasePathEffectAction, deps);
    expect(hidden(scene, 'p')).toBe(false);
  });
});

describe('the settings form', () => {
  it('reads and writes the text-along fields', () => {
    const { scene, deps, fx } = textAlong();
    const { values } = readPathEffectSettings(deps);
    expect(values).toMatchObject({ texts: 1, textAlong: { side: 'auto', start: 0, anchor: 'baseline' } });
    expect(pathEffectSettingsParams('textAlong.side', 'flipped')).toEqual({ kind: 'textAlong', side: 'flipped' });
    run(editPathEffectAction, deps, { kind: 'textAlong', side: 'flipped' });
    expect(pathEffectOf(scene.get(fx as NodeId))).toMatchObject({ side: 'flipped' });
    run(editPathEffectAction, deps, { kind: 'textAlong', align: 'center', shift: 4, overflow: 'fit', start: 1.5 });
    expect(pathEffectOf(scene.get(fx as NodeId))).toMatchObject({ align: 'center', shift: 4, overflow: 'fit', start: 1 });
    run(editPathEffectAction, deps, { kind: 'textAlong', start: -2, anchor: 'center' });
    expect(pathEffectOf(scene.get(fx as NodeId))).toMatchObject({ start: 0, anchor: 'center' });
  });
});

describe('Expand to Paths during an open edit of its text', () => {
  const BARS: OutlineFace = {
    unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.6, kernOf: () => 0, glyphD: () => 'M0 -0.5L0.2 -0.5L0.2 0L0 0Z',
  };
  const STYLE = { fontFamily: 'expand-bars', fontSize: 16 };

  it('bakes the glyphs the text stores, and the canceled edit leaves the document as Expand left it', async () => {
    registerFontOutlines('expand-bars', {}, new ArrayBuffer(4), { parser: () => BARS });
    await loadTextOutlines({ text: 'Hi', style: STYLE });
    const env = setup(['p', 't']);
    env.scene.untracked(() => env.scene.update('t' as NodeId, { data: { text: 'Hi', style: STYLE } }));
    run(textAlongAction, env.deps);
    // An open in-place edit shows its draft as a data override, as `useSceneTextEdit` does.
    const draft = env.scene.overrides.hold();
    draft.show([['t' as NodeId, { data: (stored) => ({ ...(stored as object), text: 'Hi!!!' }) }]]);
    run(expandPathEffectAction, env.deps);
    const baked = env.selected();
    expect(baked).toHaveLength(2);
    const entries = env.scene.historyEntries();
    const roots = [...env.scene.roots];
    draft.drop();
    expect(env.scene.historyEntries()).toEqual(entries);
    expect(env.scene.roots).toEqual(roots);
  });
});

describe('a path drawn to one point as the path', () => {
  const dot = {
    id: 'z' as NodeId, kind: 'mark' as const, layer: 'default' as const, pose: { x: 10, y: 10, width: 0, height: 0 },
    data: { path: { kind: 'polygon', commands: new Uint8Array([0, 1]), coords: new Float32Array([10, 10, 10, 10]), fillRule: 'nonzero' }, stroke: { paint: { color: '#000' }, width: 1 } },
  };

  it('makes no tween, bend, repeat, or text along it', () => {
    const scene: TestScene = createScene<unknown, 'default', RectPose>({
      systemLayers: [{ id: 'default' }],
      registry: withPathEffectsRegistry(),
      initial: [box('r'), box('s'), text('t'), dot],
    });
    let current: string[] = [];
    const deps = { scene, operands: { get: () => current, set: (next: string[]) => { current = next; } } } as unknown as InvocationCtx['deps'];
    const cases: [{ enabled?: unknown; invoker?: unknown }, string[]][] = [
      [tweenAction, ['r', 's', 'z']], [bendAlongAction, ['r', 'z']], [repeatAlongAction, ['r', 'z']], [textAlongAction, ['t', 'z']],
    ];
    for (const [action, selection] of cases) {
      current = selection;
      expect((action.enabled as (d: unknown) => unknown)(deps)).toBe(ActionDisabledReason.NotApplicable);
      run(action, deps);
      expect(scene.roots).toEqual(['r', 's', 't', 'z']);
    }
  });
});
