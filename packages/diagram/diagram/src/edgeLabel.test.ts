import { describe, it, expect, vi } from 'vitest';
import { AUTO_POSE_DESCRIPTOR, createScene, effectivePose, type Scene } from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import { EDGE_DERIVE_PATH } from './edge';
import {
  EDIT_EDGE_LABEL_ACTION_ID, END_LABEL_PLACEMENT, edgeLabelSpec, endLabelIdOf, labelEndOf, createEditEdgeLabelAction, editEdgeLabelBinding, labelSize,
} from './edgeLabel';
import { seqMeasure } from './sequence/metrics';
import { LABEL_DERIVE_POSE } from './label';
import { diagramScene } from './fromData';
import { pagedScene } from './offPage/pagedFixture';
import { roleEdgeStyle, themeLabelStyle } from './theme/resolve';
import { DIAGRAM_THEMES } from './theme/themes';
import { DIAGRAM_THEME_KEY } from './theme/types';

interface Rect { x: number; y: number; width: number; height: number }
type Sc = Scene<unknown, 'main', Rect>;

function sceneWithEdge(withLabel = false): Sc {
  const scene = createScene<unknown, 'main', Rect>({ systemLayers: [{ id: 'main' }] });
  for (const [id, x] of [['a', 0], ['b', 300]] as const) {
    scene.add({ id: id as never, kind: 'mark', layer: 'main', pose: { x, y: 0, width: 100, height: 40 }, data: { diagram: {} } });
  }
  scene.add({
    id: 'e1' as never, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
    data: { diagram: { from: { nodeId: 'a' }, to: { nodeId: 'b' }, router: 'straight' } },
    dependsOn: ['a' as never, 'b' as never], derivePath: EDGE_DERIVE_PATH as never,
  });
  if (withLabel) scene.add(edgeLabelSpec('e1', 'hi', { layer: 'main' }) as never);
  return scene;
}

function runOn(action: ReturnType<typeof createEditEdgeLabelAction>, deps: ActionDeps, at = { x: 150, y: 20 }) {
  if (action.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
  action.invoker.run(deps, { world: { x: at.x, y: at.y } });
}

const depsOf = (scene: Sc, extra: object = {}, under: string | null = 'e1') =>
  ({ scene, nodeAtPoint: () => under, ...extra }) as unknown as ActionDeps;

describe('edgeLabelSpec', () => {
  it('names the label after its edge, depends on it, and derives its pose', () => {
    const spec = edgeLabelSpec('e1', 'weight', { layer: 'main' });
    expect(spec).toMatchObject({
      id: 'e1/label', kind: 'mark', layer: 'main', pickable: false, dependsOn: ['e1'],
      derivePose: LABEL_DERIVE_POSE,
      data: { diagram: { label: { at: 'mid', offset: 9 } }, text: 'weight' },
    });
  });

  it('sizes the box from the measure it is given, in the style it is given', () => {
    const measure = vi.fn(() => ({ width: 42, height: 9 }));
    const style = { fontFamily: 'serif', fontSize: 10 };
    const spec = edgeLabelSpec('e1', 'x', { layer: 'main', measure, style, label: { at: 'end' }, fill: '#f00' });
    expect(measure).toHaveBeenCalledWith('x', style);
    // The measured height (9) is ignored on purpose: a label's height is its font size.
    expect(spec.pose).toEqual({ x: 0, y: 0, width: 42, height: 10 });
    expect(spec.data).toMatchObject({ diagram: { label: { at: 'end' } }, style, fill: { paint: { color: '#f00' } } });
  });
  it('measures a style that names no size at the size it sets the height to', () => {
    const measure = vi.fn((_text: string, style: { fontSize?: number }) => ({ width: style.fontSize ?? 16, height: 0 }));
    const spec = edgeLabelSpec('e1', 'yes', { layer: 'main', style: { fontFamily: 'Inter' }, measure });
    expect(spec.pose).toMatchObject({ width: 10, height: 10 });
  });
});

describe('diagramScene labels', () => {
  it("builds a labeled edge's label node through the helper", () => {
    const specs = diagramScene({ nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ id: 'e', from: 'a', to: 'b', label: 'w' }] });
    const label = specs.find((s) => s.id === 'e/label')!;
    expect(label).toMatchObject({
      kind: 'mark', layer: 'main', pickable: false, dependsOn: ['e'], derivePose: LABEL_DERIVE_POSE,
      data: { diagram: { label: { offset: 9 } }, text: 'w', style: { fontFamily: 'sans-serif', fontSize: 10 } },
    });
  });
});

describe('createEditEdgeLabelAction', () => {
  it('binds a double-click', () => {
    expect(editEdgeLabelBinding()).toMatchObject({ spec: { kind: 'doubleClick' }, actionId: EDIT_EDGE_LABEL_ACTION_ID });
    expect(createEditEdgeLabelAction().id).toBe(EDIT_EDGE_LABEL_ACTION_ID);
  });

  it('adds a label to an unlabeled edge in one history entry, then begins editing it', () => {
    const scene = sceneWithEdge();
    const before = scene.renderOrderNodes().length;
    const startEdit = vi.fn();
    runOn(createEditEdgeLabelAction(), depsOf(scene, { textEdit: { startEdit } }));
    expect(scene.renderOrderNodes()).toHaveLength(before + 1);
    expect(scene.get('e1/label' as never)).toBeDefined();
    expect(startEdit).toHaveBeenCalledWith('e1/label');
    expect(scene.undo()).toBe(true);
    expect(scene.renderOrderNodes()).toHaveLength(before);
  });

  it("puts a new label on its edge's page in a paged scene, as a connect puts the edge", () => {
    const scene = pagedScene([
      { id: 'a', kind: 'mark', layer: 'main', pose: { x: 250, y: 10, width: 40, height: 20 }, data: { diagram: {} } },
      { id: 'b', kind: 'mark', layer: 'main', pose: { x: 380, y: 60, width: 40, height: 20 }, data: { diagram: {} } },
      {
        id: 'e1', kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
        data: { diagram: { from: {}, to: {}, router: 'straight' } },
        dependsOn: ['a', 'b'], derivePath: EDGE_DERIVE_PATH,
      },
    ]);
    const edgeParent = scene.get('e1' as never)!.parent;
    runOn(createEditEdgeLabelAction(), depsOf(scene as never, { textEdit: { startEdit: vi.fn() } }));
    expect(scene.get('e1/label' as never)!.parent).toBe(edgeParent);
  });

  it('sets a new label in the style and color it is given', () => {
    const scene = sceneWithEdge();
    const style = { fontFamily: 'serif', fontSize: 14 };
    runOn(createEditEdgeLabelAction({ style, fill: '#222' }), depsOf(scene, { textEdit: { startEdit: vi.fn() } }));
    const data = scene.get('e1/label' as never)!.data as { style: unknown; fill: { paint: { color: string } } };
    expect(data.style).toEqual(style);
    expect(data.fill.paint.color).toBe('#222');
  });

  it("sets a new label in the diagram theme's label face and color when given none", () => {
    const scene = sceneWithEdge();
    scene.doc.set(DIAGRAM_THEME_KEY, 'blueprint');
    runOn(createEditEdgeLabelAction(), depsOf(scene, { textEdit: { startEdit: vi.fn() } }));
    const data = scene.get('e1/label' as never)!.data as { style: unknown; fill: { paint: { color: string } } };
    const blueprint = DIAGRAM_THEMES.blueprint!;
    expect(data.style).toEqual(themeLabelStyle(blueprint));
    expect(data.fill.paint.color).toBe(roleEdgeStyle(blueprint).label);
  });

  it("colors a new label by its connector's role, as one labeled in the data is", () => {
    const theme = DIAGRAM_THEMES.blueprint!;
    const role = Object.keys(theme.roles).find((r) => roleEdgeStyle(theme, r).label !== roleEdgeStyle(theme).label)!;
    const fillOf = (label?: string) => {
      const specs = diagramScene({
        nodes: [{ id: 'a' }, { id: 'b' }], edges: [{ id: 'e1', from: 'a', to: 'b', style: role, ...(label ? { label } : {}) }],
      }, { theme });
      const scene = createScene<unknown, 'main', Rect>({ systemLayers: [{ id: 'main' }], initial: specs as never });
      scene.doc.set(DIAGRAM_THEME_KEY, 'blueprint');
      if (label === undefined) runOn(createEditEdgeLabelAction(), depsOf(scene, { textEdit: { startEdit: vi.fn() } }), { x: -500, y: -500 });
      return (scene.get('e1/label' as never)!.data as { fill: { paint: { color: string } } }).fill.paint.color;
    };
    expect(fillOf()).toBe(fillOf('w'));
    expect(fillOf()).toBe(roleEdgeStyle(theme, role).label);
  });

  it('adds nothing to a labeled edge and begins on the existing label', () => {
    const scene = sceneWithEdge(true);
    const before = scene.renderOrderNodes().length;
    const startEdit = vi.fn();
    runOn(createEditEdgeLabelAction(), depsOf(scene, { textEdit: { startEdit } }));
    expect(scene.renderOrderNodes()).toHaveLength(before);
    expect(startEdit).toHaveBeenCalledWith('e1/label');
  });

  it('hands the edge id to a custom commit instead of editing', () => {
    const scene = sceneWithEdge();
    const commit = vi.fn();
    const deps = depsOf(scene);
    runOn(createEditEdgeLabelAction({ commit }), deps);
    expect(commit).toHaveBeenCalledWith('e1', expect.objectContaining({ deps }));
    expect(scene.get('e1/label' as never)).toBeUndefined();
  });

  it("edits the label under the pointer, not the label of a connector passing beneath it", () => {
    const scene = sceneWithEdge(true);
    scene.add({
      id: 'e2' as never, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: { nodeId: 'b' }, to: { nodeId: 'a' }, router: 'straight' } },
      dependsOn: ['b' as never, 'a' as never], derivePath: EDGE_DERIVE_PATH as never,
    });
    const box = AUTO_POSE_DESCRIPTOR.getBounds(effectivePose(scene as never, scene.get('e1/label' as never)! as never));
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const commit = vi.fn();
    const action = createEditEdgeLabelAction({ commit });
    runOn(action, depsOf(scene, {}, 'e2'), at);
    expect(commit).toHaveBeenCalledWith('e1', expect.anything(), 'e1/label');
    expect(action.enabled?.(depsOf(scene, {}, 'e2'), at)).toBe(true);
  });

  it("edits the label a press on the label layer reports", () => {
    const scene = sceneWithEdge(true);
    const commit = vi.fn();
    const action = createEditEdgeLabelAction({ commit });
    if (action.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
    const payload = { targetId: 'e1/label', labelId: 'e1/label', edgeId: 'e1' };
    action.invoker.run(depsOf(scene, {}, null), { world: { x: -500, y: -500 }, affordance: { payload } });
    expect(commit).toHaveBeenCalledWith('e1', expect.anything(), 'e1/label');
  });

  it('declines a double-click that is not on an edge', () => {
    const scene = sceneWithEdge();
    const action = createEditEdgeLabelAction();
    expect(action.enabled?.(depsOf(scene, {}, 'a'), { x: 10, y: 10 })).not.toBe(true);
    expect(action.enabled?.(depsOf(scene), { x: 150, y: 20 })).toBe(true);
  });
});

describe('createEditEdgeLabelAction beside a connector named as the label would be', () => {
  it('adds and then edits a label of its own, leaving the other connector alone', () => {
    const scene = sceneWithEdge();
    scene.add({
      id: 'e1/label' as never, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { diagram: { from: {}, to: {}, router: 'straight' } },
      dependsOn: ['a' as never, 'b' as never], derivePath: EDGE_DERIVE_PATH as never,
    });
    const startEdit = vi.fn();
    const deps = depsOf(scene, { textEdit: { startEdit } });
    const before = scene.renderOrderNodes().length;
    runOn(createEditEdgeLabelAction(), deps, { x: 110, y: 20 });
    runOn(createEditEdgeLabelAction(), deps, { x: 110, y: 20 });
    expect(scene.renderOrderNodes()).toHaveLength(before + 1);
    const [[first], [second]] = startEdit.mock.calls as [string][];
    expect(second).toBe(first);
    expect(first).not.toBe('e1/label');
    expect(scene.get(first as never)).toMatchObject({ dependsOn: ['e1'], data: { diagram: { label: { at: 'mid' } } } });
  });
});

describe('createEditEdgeLabelAction on something locked', () => {
  const END = endLabelIdOf('e1', 'to');
  /** What double-clicking the middle of `at` (a label), else the bare route, does for each kind of commit. */
  function attempt(scene: Sc, at?: string) {
    const box = at === undefined ? { x: 110, y: 20, width: 0, height: 0 } : AUTO_POSE_DESCRIPTOR.getBounds(effectivePose(scene as never, scene.get(at as never)! as never));
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const before = scene.renderOrderNodes().length;
    const startEdit = vi.fn();
    const commit = vi.fn();
    const deps = depsOf(scene, { textEdit: { startEdit } });
    runOn(createEditEdgeLabelAction(), deps, point);
    runOn(createEditEdgeLabelAction({ commit }), deps, point);
    const enabled = createEditEdgeLabelAction().enabled!(deps, point) === true;
    return { enabled, edits: startEdit.mock.calls.length, commits: commit.mock.calls.length, added: scene.renderOrderNodes().length - before };
  }
  const DECLINED = { enabled: false, edits: 0, commits: 0, added: 0 };

  it('adds no label to a locked connector', () => {
    const scene = sceneWithEdge();
    scene.setLocked('e1' as never, true);
    expect(attempt(scene)).toEqual(DECLINED);
    scene.setLocked('e1' as never, false);
    expect(attempt(scene)).toEqual({ enabled: true, edits: 1, commits: 1, added: 1 });
  });

  it('leaves the middle label alone for a click on a locked end label over the route', () => {
    const scene = sceneWithEdge(true);
    scene.add(edgeLabelSpec('e1', '0..*', { layer: 'main', id: END, label: { at: 'end', inset: 4 } }) as never);
    scene.setLocked(END as never, true);
    expect(attempt(scene, END)).toEqual(DECLINED);
    scene.setHidden(END as never, true);
    expect(attempt(scene, END)).toMatchObject({ enabled: true, edits: 1 });
  });

  it('declines a locked middle label, clicked on it or on its connector', () => {
    const scene = sceneWithEdge(true);
    scene.setLocked('e1/label' as never, true);
    expect(attempt(scene, 'e1/label')).toEqual(DECLINED);
    expect(attempt(scene)).toEqual(DECLINED);
  });

  it('declines a label on a locked connector', () => {
    const scene = sceneWithEdge(true);
    scene.setLocked('e1' as never, true);
    expect(attempt(scene, 'e1/label')).toEqual(DECLINED);
  });
});

describe('estimated text widths', () => {
  it('count a style\'s tracking for a label and a sequence diagram\'s text, as for a shape\'s rows', () => {
    const plain = { fontFamily: 'sans-serif', fontSize: 10 };
    const tracked = { ...plain, tracking: 0.1 };
    expect(labelSize('abcd', tracked).width - labelSize('abcd', plain).width).toBeCloseTo(4);
    const seq = seqMeasure(undefined, plain);
    expect(seq.text('abcd', { tracking: 0.1 }).width - seq.text('abcd').width).toBeCloseTo(4);
  });
});

describe('createEditEdgeLabelAction on an end label', () => {
  const withEndLabel = () => {
    const scene = sceneWithEdge();
    scene.add(edgeLabelSpec('e1', '0..*', { layer: 'main', id: endLabelIdOf('e1', 'to'), label: END_LABEL_PLACEMENT }) as never);
    return scene;
  };
  const press = { kind: 'layer:diagram-edge-labels', payload: { targetId: 'e1/label:to', labelId: 'e1/label:to', edgeId: 'e1' } };

  it('edits the end label a double-click pressed, adding no middle label', () => {
    const scene = withEndLabel();
    const startEdit = vi.fn();
    const action = createEditEdgeLabelAction();
    if (action.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
    action.invoker.run(depsOf(scene, { textEdit: { startEdit } }), { world: { x: 380, y: 20 }, affordance: press });
    expect(startEdit).toHaveBeenCalledWith('e1/label:to');
    expect(scene.get('e1/label' as never)).toBeUndefined();
  });

  it('hands a custom commit the end label pressed, which labelEndOf reads as its end', () => {
    const commit = vi.fn();
    const action = createEditEdgeLabelAction({ commit });
    if (action.invoker?.timing !== 'immediate') throw new Error('expected an immediate invoker');
    action.invoker.run(depsOf(withEndLabel()), { world: { x: 380, y: 20 }, affordance: press });
    expect(commit).toHaveBeenCalledWith('e1', expect.anything(), 'e1/label:to');
    expect(labelEndOf('e1', 'e1/label:to')).toBe('to');
    expect(labelEndOf('e1', 'e1/label:from')).toBe('from');
    expect(labelEndOf('e1', 'e1/label')).toBeNull();
    expect(labelEndOf('e1', undefined)).toBeNull();
  });
});
