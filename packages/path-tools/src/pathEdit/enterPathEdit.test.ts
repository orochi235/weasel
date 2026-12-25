import { describe, expect, it, vi } from 'vitest';
import { ActionDisabledReason, type ImmediateInvoker } from '@weasel-js/routing';
import { pathFromD } from '@weasel-js/geom';
import {
  asNodeId, createScene, PATH_EFFECT_DERIVATIONS, pathEffectNode, type RectPose, withPathEffectsRegistry,
} from '@weasel-js/core';
import { enterPathEditAction } from './enterPathEdit';

/** A selection dep over a plain array; `refuse` names ids the selection policy will not take. */
function selectionOf(ids: string[], refuse: string[] = []) {
  let current = [...ids];
  return {
    get: () => current,
    applyClick: vi.fn((id: string) => { if (!refuse.includes(id)) current = [id]; }),
  };
}

function run(opts: { selected: string[]; editable: string[]; under: string | null; refuse?: string[] }) {
  const setEditingId = vi.fn();
  const selection = selectionOf(opts.selected, opts.refuse);
  const deps = {
    editAnchors: { getEditablePath: (id: string) => (opts.editable.includes(id) ? {} : null), setEditingId },
    operands: { get: () => opts.selected },
    selection,
    nodeAtPoint: () => opts.under,
  };
  (enterPathEditAction.invoker as ImmediateInvoker).run(deps as never, { world: { x: 5, y: 5 } });
  return Object.assign(setEditingId, { selection });
}

describe('enterPathEdit', () => {
  it('opens the shape a double-click pressed, though its release drifted onto another shape or off both', () => {
    const at = (p: { x: number; y: number }) => (p.x < 10 ? 'a' : p.x < 20 ? 'b' : null);
    const drift = (release: { x: number; y: number }) => {
      const setEditingId = vi.fn();
      const deps = {
        editAnchors: { getEditablePath: () => ({}), setEditingId },
        operands: { get: () => [] },
        selection: selectionOf([]),
        nodeAtPoint: at,
      };
      (enterPathEditAction.invoker as ImmediateInvoker).run(deps as never, { world: release, press: { x: 9, y: 5 } });
      return setEditingId;
    };
    expect(drift({ x: 11, y: 5 })).toHaveBeenCalledWith('a');
    expect(drift({ x: 30, y: 5 })).toHaveBeenCalledWith('a');
  });

  it('opens the editable path under the pointer, not the first selected one', () => {
    expect(run({ selected: ['a', 'b'], editable: ['a', 'b'], under: 'b' })).toHaveBeenCalledWith('b');
  });

  it('falls back to the first selected editable path when none is under the pointer', () => {
    expect(run({ selected: ['r', 'a'], editable: ['a'], under: null })).toHaveBeenCalledWith('a');
    expect(run({ selected: ['r', 'a'], editable: ['a'], under: 'r' })).toHaveBeenCalledWith('a');
  });

  it('selects an unselected path under the pointer before opening it', () => {
    const opened = run({ selected: ['a'], editable: ['a', 'b'], under: 'b' });
    expect(opened.selection.get()).toEqual(['b']);
    expect(opened).toHaveBeenCalledWith('b');
  });

  it('opens nothing when the selection refuses the path under the pointer', () => {
    const opened = run({ selected: ['a'], editable: ['a', 'b'], under: 'b', refuse: ['b'] });
    expect(opened.selection.get()).toEqual(['a']);
    expect(opened).not.toHaveBeenCalled();
  });

  it('leaves a double-click on an unselected body with no editable path to that body', () => {
    expect(run({ selected: ['a'], editable: ['a'], under: 'img' })).not.toHaveBeenCalled();
  });

  it('stands aside where the double-click names a group above the path under it', () => {
    const hitAt = (named: string | undefined) => () => ({
      bodyTarget: 'unselected-body' as const, bodyKind: 'path', id: 'member',
      ...(named ? { doubleClick: { bodyTarget: 'unselected-body' as const, bodyKind: 'group', id: named } } : {}),
    });
    const enabled = enterPathEditAction.enabled!;
    const member = {
      editAnchors: { getEditablePath: (id: string) => (id === 'member' ? {} : null) },
      operands: { get: () => [] },
      nodeAtPoint: () => 'member',
    };
    expect(enabled({ ...member, hitAt: hitAt('outer') } as never, { x: 5, y: 5 })).toBe(ActionDisabledReason.NotApplicable);
    expect(enabled({ ...member, hitAt: hitAt(undefined) } as never, { x: 5, y: 5 })).toBe(true);
  });

  it('stands aside where neither the node under the pointer nor any selected one has an editable path', () => {
    const deps = (under: string | null, selected: string[]) => ({
      editAnchors: { getEditablePath: (id: string) => (id === 'path' ? {} : null) },
      operands: { get: () => selected },
      nodeAtPoint: () => under,
    }) as never;
    const enabled = enterPathEditAction.enabled!;
    expect(enabled(deps('text', []), { x: 5, y: 5 })).toBe(ActionDisabledReason.NotApplicable);
    expect(enabled(deps('text', ['text', 'path']), { x: 5, y: 5 })).toBe(true);
    expect(enabled(deps(null, []))).toBe(ActionDisabledReason.NotApplicable);
  });

  describe('on a text-along node hiding its sources', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      registry: withPathEffectsRegistry(),
      initial: [
        { id: asNodeId('t'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 50, height: 20 }, data: { text: 'Hi' } },
        { id: asNodeId('p'), kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 50, height: 1 }, data: { path: pathFromD('M0 50 L50 50') } },
        { ...pathEffectNode({ kind: 'textAlong', hideSources: true }, [asNodeId('t'), asNodeId('p')], 'main', PATH_EFFECT_DERIVATIONS), id: asNodeId('fx') },
      ],
    });
    const invoke = (params: { world: { x: number; y: number } } | undefined, under: string | null) => {
      const setEditingId = vi.fn();
      const deps = {
        editAnchors: { getEditablePath: (id: string) => (id === 'p' ? {} : null), setEditingId },
        operands: { get: () => ['fx'] },
        selection: selectionOf(['fx']),
        nodeAtPoint: () => under,
        scene,
      };
      (enterPathEditAction.invoker as ImmediateInvoker).run(deps as never, params);
      return setEditingId;
    };

    it('edits its path when entered from the selection', () => {
      expect(invoke(undefined, null)).toHaveBeenCalledWith('p');
    });

    it('leaves a double-click on the effect itself to its text', () => {
      expect(invoke({ world: { x: 5, y: 5 } }, 'fx')).not.toHaveBeenCalled();
    });

    it('enters no path edit on a double-click between its glyphs, where nothing is under the pointer', () => {
      expect(invoke({ world: { x: 40, y: 45 } }, null)).not.toHaveBeenCalled();
    });
  });
});
