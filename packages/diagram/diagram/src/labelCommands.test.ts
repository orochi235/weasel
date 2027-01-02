import { describe, expect, it, vi } from 'vitest';
import { createScene, type Scene } from '@weasel-js/core';
import { ActionDisabledReason, type ActionDeps, type InvocationCtx } from '@weasel-js/routing';
import { labelMoveOf } from './diagramEditing';
import { EDGE_DERIVE_PATH } from './edge';
import { END_LABEL_PLACEMENT, edgeLabelSpec, endLabelIdOf } from './edgeLabel';
import { LABEL_PLACEMENT, diagramLabelOf, type DiagramLabel } from './labelTrait';
import { movedLabelData, type LabelEdit } from './moveLabelAction';
import { createResetLabelAction, RESET_LABEL_ACTION_ID } from './labelCommands';

interface Rect { x: number; y: number; width: number; height: number }
type Sc = Scene<unknown, 'main', Rect>;

/** Boxes a, b and c, edges ab and bc, each labeled. */
function load(): Sc {
  const scene = createScene<unknown, 'main', Rect>({ systemLayers: [{ id: 'main' }] });
  for (const [id, x] of [['a', 0], ['b', 300], ['c', 600]] as const) {
    scene.add({ id: id as never, kind: 'mark', layer: 'main', pose: { x, y: 0, width: 100, height: 40 }, data: { diagram: {} } });
  }
  for (const [id, from, to] of [['ab', 'a', 'b'], ['bc', 'b', 'c']] as const) {
    scene.add({
      id: id as never, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: { nodeId: from }, to: { nodeId: to }, router: 'straight' } },
      dependsOn: [from as never, to as never], derivePath: EDGE_DERIVE_PATH as never,
    });
    scene.add(edgeLabelSpec(id, 'Yes', { layer: 'main' }) as never);
  }
  return scene;
}

/** What a committed drag leaves on the label `id`, by default the edge's middle one. */
function drag(scene: Sc, edge: string, id = `${edge}/label`, spot = { at: 0.3, offset: -20 }): void {
  scene.update(id as never, { data: movedLabelData(scene.get(id as never)!.data, spot) as never });
}
const labelOf = (scene: Sc, edge: string, id = `${edge}/label`) => diagramLabelOf(scene.get(id as never)!)!;
/** Give `ab`'s middle label `placement`, as an author would. */
const authored = (scene: Sc, placement: DiagramLabel) => {
  const node = scene.get('ab/label' as never)!;
  scene.update(node.id, { data: { ...(node.data as object), diagram: { label: placement } } as never });
};
const depsOf = (scene: Sc) => ({ scene }) as unknown as ActionDeps;

function run(scene: Sc, selected: string[], commit?: (edit: LabelEdit, ctx: InvocationCtx) => void): void {
  const invoker = createResetLabelAction({ selected: () => selected, ...(commit ? { commit } : {}) }).invoker!;
  if (invoker.timing !== 'immediate') throw new Error('expected an immediate invoker');
  invoker.run(depsOf(scene), undefined);
}

describe('createResetLabelAction', () => {
  it('has the id the contribution registers', () => {
    expect(createResetLabelAction({ selected: () => [] }).id).toBe(RESET_LABEL_ACTION_ID);
  });

  it('puts a dragged label back at LABEL_PLACEMENT, in one history entry', () => {
    const scene = load();
    drag(scene, 'ab');
    drag(scene, 'bc');
    const depth = scene.historyEntries().length;
    run(scene, ['ab', 'bc']);
    expect(labelOf(scene, 'ab')).toEqual(LABEL_PLACEMENT);
    expect(labelOf(scene, 'bc')).toEqual(LABEL_PLACEMENT);
    expect(scene.historyEntries().length).toBe(depth + 1);
    expect(scene.historyEntries().at(-1)?.label).toBe('Reset label');
    scene.undo();
    expect(labelOf(scene, 'ab').dodge).toBe(false);
    expect(labelOf(scene, 'bc').dodge).toBe(false);
  });

  it('is disabled for a locked dragged label and for one on a locked edge', () => {
    const scene = load();
    drag(scene, 'ab');
    const enabled = () => createResetLabelAction({ selected: () => ['ab'] }).enabled!(depsOf(scene));
    scene.setLocked('ab/label' as never, true);
    expect(enabled()).toBe(ActionDisabledReason.NotApplicable);
    scene.setLocked('ab/label' as never, false);
    scene.setLocked('ab' as never, true);
    expect(enabled()).toBe(ActionDisabledReason.NotApplicable);
  });

  it('resets only the unlocked label, in one history entry', () => {
    const scene = load();
    drag(scene, 'ab');
    drag(scene, 'bc');
    scene.setLocked('ab/label' as never, true);
    const depth = scene.historyEntries().length;
    run(scene, ['ab', 'bc']);
    expect(labelOf(scene, 'ab').dodge).toBe(false);
    expect(labelOf(scene, 'bc')).toEqual(LABEL_PLACEMENT);
    expect(scene.historyEntries().length).toBe(depth + 1);
  });

  it('is disabled with no edge selected, and for an edge whose label was never dragged', () => {
    const scene = load();
    drag(scene, 'bc');
    const enabled = (selected: string[]) => createResetLabelAction({ selected: () => selected }).enabled!(depsOf(scene));
    expect(enabled([])).toBe(ActionDisabledReason.NotApplicable);
    expect(enabled(['ab'])).toBe(ActionDisabledReason.NotApplicable);
    expect(enabled(['ab', 'bc'])).toBe(true);
  });

  it.each([
    [LABEL_PLACEMENT, LABEL_PLACEMENT],
    [{ at: 'mid', offset: 24, inherited: true }, null],
  ] as const)('reports the reset placement according to its source (%o)', (home, placement) => {
    const scene = load();
    authored(scene, home);
    drag(scene, 'ab');
    const commit = vi.fn();
    run(scene, ['ab', 'bc'], commit);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.calls[0]![0]).toEqual({ labelId: 'ab/label', edgeId: 'ab', placement });
    expect((commit.mock.calls[0]![1] as InvocationCtx).deps.scene).toBe(scene);
    run(scene, ['ab']);
    expect(labelOf(scene, 'ab')).toEqual(home);
  });

  it('puts a dragged end label back at its own end, with its inset, and reports where through commit', () => {
    const scene = load();
    const to = endLabelIdOf('ab', 'to');
    const home: DiagramLabel = { ...END_LABEL_PLACEMENT, at: 'end' };
    scene.add(edgeLabelSpec('ab', '0..*', { layer: 'main', id: to, label: home }) as never);
    drag(scene, 'ab', to, { at: 0.6, offset: 14 });
    const commit = vi.fn();
    run(scene, ['ab'], commit);
    expect(commit.mock.calls.map(([edit]) => labelMoveOf(edit))).toContainEqual({ edge: 'ab', end: 'to', placement: home });
    run(scene, ['ab']);
    expect(labelOf(scene, 'ab', to)).toEqual(home);
    expect(scene.historyEntries().at(-1)?.label).toBe('Reset label');
  });

  it('is disabled for an authored placement no drag moved, dodge: false or not', () => {
    const scene = load();
    const enabled = () => createResetLabelAction({ selected: () => ['ab'] }).enabled!(depsOf(scene));
    authored(scene, { at: 0.3, offset: 12, dodge: false });
    expect(enabled()).toBe(ActionDisabledReason.NotApplicable);
    authored(scene, { at: 0.2, offset: 5 });
    expect(enabled()).toBe(ActionDisabledReason.NotApplicable);
  });

  it('gives back the authored fraction and dodge: false a drag replaced, after a second drag too', () => {
    const scene = load();
    const own: DiagramLabel = { at: 0.3, offset: 12, dodge: false };
    authored(scene, own);
    drag(scene, 'ab');
    drag(scene, 'ab', 'ab/label', { at: 0.8, offset: 30 });
    expect(labelOf(scene, 'ab').draggedFrom).toEqual(own);
    const commit = vi.fn();
    run(scene, ['ab'], commit);
    expect(commit.mock.calls[0]![0]).toEqual({ labelId: 'ab/label', edgeId: 'ab', placement: own });
    run(scene, ['ab']);
    expect(labelOf(scene, 'ab')).toEqual(own);
    expect(scene.historyEntries().at(-1)?.label).toBe('Reset label');
  });

  it('keeps no record of the placement a layout chose, only where it sits', () => {
    const scene = load();
    authored(scene, { at: { near: { x: 200, y: 40 }, laidOut: true }, offset: 9, placed: { at: 0.4, offset: 9 } });
    drag(scene, 'ab');
    expect(labelOf(scene, 'ab').draggedFrom).toEqual(LABEL_PLACEMENT);
  });
});
