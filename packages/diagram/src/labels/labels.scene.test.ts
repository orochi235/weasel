import { describe, expect, it } from 'vitest';
import { createScene, documentPose, type RectPose, type Scene } from '@weasel-js/core';
import { EDGE_DERIVE_PATH, withDiagramRegistry } from '../edge';
import type { RowTextStyle } from '../body';
import { edgeLabelSpec, labelSize } from '../edgeLabel';
import { diagramLabelOf, type DiagramLabel } from '../labelTrait';
import { installHops } from '../hops/install';
import { HOPS_DOC_KEY } from '../hops/types';
import { CHILD_EDITS, placedByFirstChild } from '../placedChildren.fixture';
import { installLabelPlacement } from './install';
import * as ops from '@weasel-js/core/ops';

type LabelScene = Scene<unknown, 'main', RectPose>;

const box = (id: string, x: number, y: number, width = 100, height = 60) =>
  ({ id: id as never, kind: 'mark' as const, layer: 'main' as const, pose: { x, y, width, height }, data: { diagram: {} } });

const connector = (id: string, from: string, to: string) => ({
  id: id as never,
  kind: 'mark' as const,
  layer: 'main' as const,
  pose: { x: 0, y: 0, width: 0, height: 0 },
  data: { diagram: { from: { port: 'e' }, to: { port: 'w' }, router: 'straight' } },
  dependsOn: [from as never, to as never],
  derivePath: EDGE_DERIVE_PATH,
});

function load(label: DiagramLabel = { at: 'mid', offset: 9 }) {
  const scene: LabelScene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    registry: withDiagramRegistry(),
    initial: [
      box('a', 0, 0), box('b', 400, 0), box('c', 1000, 1000, 40, 24), connector('ab', 'a', 'b'),
      edgeLabelSpec('ab', 'note', { layer: 'main', label }),
    ] as never,
  });
  const placement = installLabelPlacement(scene);
  const adapter = { setPose: (id: string, pose: RectPose) => scene.setPose(id as never, pose) };
  const move = (id: string, to: RectPose) =>
    scene.applyBatch([ops.setPose({ id, from: scene.get(id as never)!.pose, to })], 'Move', adapter);
  return { scene, placement, move };
}

const labelOf = (scene: LabelScene) => diagramLabelOf(scene.get('ab/label' as never)!)!;
const labelBox = (scene: LabelScene) => documentPose(scene, scene.get('ab/label' as never)!);
const overlaps = (a: RectPose, b: RectPose) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('label placement in a scene', () => {
  it('re-places a label after a dependency-only retarget puts it on an obstacle', () => {
    const { scene, move } = load();
    scene.add(box('d', 400, 200) as never);
    move('c', { x: 215, y: 65, width: 80, height: 140 });
    expect(labelOf(scene).placed).toBeUndefined();
    scene.setDependsOn('ab' as never, ['a', 'd'] as never);
    expect(labelOf(scene).placed).toBeDefined();
  });

  it('re-places a label a move covers, in the move’s own entry, and undo puts it back', () => {
    const { scene, move } = load();
    const cover = { x: 230, y: -10, width: 40, height: 24 };
    expect(overlaps(labelBox(scene), cover)).toBe(true);
    const depth = scene.historyEntries().length;
    move('c', cover);
    expect(scene.historyEntries().length).toBe(depth + 1);
    expect(labelOf(scene).placed).toEqual({ at: 0.5, offset: -9 });
    expect(overlaps(labelBox(scene), cover)).toBe(false);
    scene.undo();
    expect(labelOf(scene).placed).toBeUndefined();
    expect(scene.get('c' as never)!.pose).toEqual({ x: 1000, y: 1000, width: 40, height: 24 });
  });

  it('sends a label back to its preference once what covered it leaves', () => {
    const { scene, move } = load();
    move('c', { x: 230, y: -10, width: 40, height: 24 });
    move('c', { x: 1000, y: 1000, width: 40, height: 24 });
    expect(labelOf(scene).placed).toBeUndefined();
  });

  it('leaves a label that opts out where it is', () => {
    const { scene, move } = load({ at: 'mid', offset: 9, dodge: false });
    move('c', { x: 230, y: -10, width: 40, height: 24 });
    expect(labelOf(scene).placed).toBeUndefined();
  });

  it('writes nothing for an edit that covers no label', () => {
    const { scene, move } = load();
    const before = scene.get('ab/label' as never)!.data;
    move('c', { x: 1200, y: 1000, width: 40, height: 24 });
    expect(scene.get('ab/label' as never)!.data).toBe(before);
  });

  it('stops placing once disposed', () => {
    const { scene, placement, move } = load();
    placement.dispose();
    move('c', { x: 230, y: -10, width: 40, height: 24 });
    expect(labelOf(scene).placed).toBeUndefined();
  });

  it('sizes a label to the text an edit gives it, in the edit’s own entry', () => {
    const { scene } = load();
    const node = scene.get('ab/label' as never)!;
    const depth = scene.historyEntries().length;
    scene.update('ab/label' as never, { data: { ...(node.data as object), text: 'a much longer note' } });
    expect(scene.historyEntries().length).toBe(depth + 1);
    const { style } = node.data as { style: RowTextStyle };
    const pose = scene.get('ab/label' as never)!.pose;
    expect({ width: pose.width, height: pose.height }).toEqual(labelSize('a much longer note', style));
    scene.undo();
    expect(scene.get('ab/label' as never)!.pose.width).toBe(node.pose.width);
  });

  describe('beside a container placed by its children', () => {
    const contained = (first: RectPose, second: RectPose, to = 'b') => {
      const scene: LabelScene = createScene<unknown, 'main', RectPose>({
        systemLayers: [{ id: 'main' }], registry: withDiagramRegistry(),
        initial: [
          box('a', 0, 0), box('b', 400, 0), box('c', 180, 190, 140, 40), ...placedByFirstChild(first, second),
          connector('ab', 'a', to), edgeLabelSpec('ab', 'note', { layer: 'main', label: { at: 'mid', offset: 9 } }),
        ] as never,
      });
      installLabelPlacement(scene);
      return scene;
    };
    const away = { x: 1000, y: 1000, width: 40, height: 24 };
    const cover = { x: 230, y: -10, width: 40, height: 24 };

    it.each(CHILD_EDITS)('re-places a label the container covers once its first child is %s', (_name, edit) => {
      const scene = contained(away, cover);
      const depth = scene.historyEntries().length;
      edit(scene);
      expect(labelOf(scene).placed).toBeDefined();
      expect(scene.historyEntries().length).toBe(depth + 1);
    });

    it.each(CHILD_EDITS)('re-places the label of a connector ending on the container once its first child is %s', (_name, edit) => {
      const scene = contained({ x: 400, y: 0, width: 100, height: 60 }, { x: 400, y: 360, width: 100, height: 60 }, 'k');
      edit(scene);
      expect(labelOf(scene).placed).toBeDefined();
    });
  });

  it('leaves a label alone on an edit after an undo, or after line jumps are drawn, that moves nothing by it', () => {
    const { scene, move } = load();
    scene.add(box('t', 100, -300) as never);
    scene.add(box('u', 100, 300) as never);
    scene.add({ ...connector('tu', 't', 'u'), data: { diagram: { from: { port: 's' }, to: { port: 'n' }, router: 'straight' } } } as never);
    installHops(scene);
    move('c', { x: 230, y: -10, width: 40, height: 24 });
    scene.undo();
    scene.doc.set(HOPS_DOC_KEY, { size: 5 });
    expect((['ab', 'tu'] as const).some((id) => (scene.get(id as never)!.data as { diagram: { hops?: unknown[] } }).diagram.hops?.length)).toBe(true);
    // Stands the label off its preference with no pass to hear it, so only a re-placement would change it back.
    const node = scene.get('ab/label' as never)!;
    const placed = { at: 0.4, offset: 9 };
    const diagram = (node.data as { diagram: object }).diagram;
    scene.untracked(() => scene.update('ab/label' as never, { data: { ...(node.data as object), diagram: { ...diagram, label: { at: 'mid', offset: 9, placed } } } }));
    move('c', { x: 1200, y: 1000, width: 40, height: 24 });
    expect(labelOf(scene).placed).toEqual(placed);
  });
});
