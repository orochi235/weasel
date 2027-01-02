import { createScene, type RectPose } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { DIVIDER_HEIGHT } from './body';
import { bodyFollower } from './bodyFollower';
import { withDiagramRegistry } from './edge';
import { diagramScene, type DataNode, type DiagramData } from './fromData';
import { bodyRules } from './bodyRules';
import { portsOf } from './ports';
import type { DiagramNode } from './types';
import * as coreOps from '@weasel-js/core/ops';

type Box = { x: number; y: number; width: number; height: number };

const DATA: DiagramData = {
  nodes: [{
    id: 'c', at: { x: 0, y: 0 }, width: 120, padding: 8, gap: 4,
    rows: [{ kind: 'label', text: 'Name' }, { kind: 'divider' }, { kind: 'label', text: 'x' }],
  }],
  edges: [],
};

function setup() {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], initial: diagramScene(DATA) as never, registry: withDiagramRegistry(),
  });
  const box = (id: string) => scene.get(id as never)!.pose as Box;
  const [name, x] = scene.childrenOf('c' as never).map(String);
  return { scene, box, name: name!, x: x! };
}

describe('bodyFollower', () => {
  it('stacks a resized body\'s rows again at its new size, in the same batch', () => {
    const { scene, box, name, x } = setup();
    const from = box('c');
    const to = { ...from, width: from.width + 60, height: from.height + 40 };
    const ops = bodyFollower(scene).finish([coreOps.setPose({ id: 'c', from, to })], 'Resize');
    scene.applyBatch(ops!, 'Resize', scene);
    expect(box(name)).toMatchObject({ x: 8, width: to.width - 16, y: 8 + 20 });
    expect(box(x).y).toBe(8 + 20 + 17 + 4 + DIVIDER_HEIGHT + 4);
  });

  it('previews the rows where the frame\'s size puts them', () => {
    const { scene, box, name } = setup();
    const from = box('c');
    const frame = new Map([['c', { ...from, height: from.height + 40 }]]);
    const preview = bodyFollower(scene).preview(frame, new Map());
    expect(preview.find((p) => p.id === name)!.pose).toMatchObject({ y: 8 + 20 });
  });

  it('leaves a body that only moved to the move', () => {
    const { scene, box } = setup();
    const from = box('c');
    const op = coreOps.setPose({ id: 'c', from, to: { ...from, x: 50 } });
    expect(bodyFollower(scene).finish([op], 'Move')).toEqual([op]);
  });

  it('moves a port label with its port when the body is resized', () => {
    const data: DiagramData = { nodes: [{ id: 'p', at: { x: 0, y: 0 }, width: 120, height: 60, lines: ['p'], portLabels: { e: 'out' } }], edges: [] };
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }], initial: diagramScene(data) as never, registry: withDiagramRegistry(),
    });
    const label = scene.childrenOf('p' as never).map(String).find((id) => (scene.get(id as never)!.data as { text?: string }).text === 'out')!;
    const was = scene.get(label as never)!.pose as Box;
    const from = scene.get('p' as never)!.pose as Box;
    const to = { ...from, width: from.width + 60, height: from.height + 40 };
    scene.applyBatch(bodyFollower(scene).finish([coreOps.setPose({ id: 'p', from, to })], 'Resize')!, 'Resize', scene);
    expect(scene.get(label as never)!.pose).toMatchObject({ x: was.x + 60, y: was.y + 20 });
  });
});

const measure = (text: string) => ({ width: text.length * 10, height: 20 });
/** Bodies recorded as `fixed`, none of which is laid out again from its text. */
const FIXED: Record<string, Partial<DataNode>> = {
  'a slot, a divider, and text': {
    rows: [{ kind: 'label', text: 'Name' }, { kind: 'divider', inset: 6 }, { kind: 'slot', id: 'pic', height: 30, width: 40 }, { kind: 'field', label: 'k', value: 'v' }],
  },
  'a header with an aside, and an image filling its row': {
    rows: [{ kind: 'header', text: 'T', aside: 'v2' }, { kind: 'slot', height: 30, image: { src: 'x.png' } }, { kind: 'divider' }, { kind: 'label', text: 'x' }],
  },
  'rows of ports': {
    outline: 'hexagon',
    rows: [{ kind: 'label', text: 'Mix' }, { kind: 'ports', left: [{ id: 'a', label: 'in' }, { id: 'b', label: 'side' }], right: [{ id: 'o', label: 'out' }] },
      { kind: 'divider' }, { kind: 'ports', left: [{ id: 'c' }], right: [{ id: 'p', label: 'aux' }], height: 30 }],
  },
  'a label on a perimeter port': { portLabels: { e: 'out', s: 'low' }, rows: [{ kind: 'header', text: 'T', aside: 'v2' }, { kind: 'label', text: 'x' }] },
};

describe.each(Object.entries(FIXED))('resizing a body with %s', (_what, own) => {
  describe.each(['top', 'center', 'bottom'] as const)('aligned %s', (verticalAlign) => {
    const dataAt = (width: number, height: number): DiagramData => ({ nodes: [{ id: 'c', at: { x: 30, y: 10 }, width, height, verticalAlign, ...own }], edges: [] });
    const fresh = diagramScene(dataAt(300, 260), { measure });
    const body = fresh.find((s) => s.id === 'c')!;

    it('puts every row, rule, and label where a body built at that size has them, live and once kept', () => {
      const scene = createScene<unknown, 'main', RectPose>({
        systemLayers: [{ id: 'main' }], initial: diagramScene(dataAt(200, 160), { measure }) as never, registry: withDiagramRegistry(),
      });
      const from = scene.get('c' as never)!.pose as RectPose;
      const follower = bodyFollower(scene);
      const live = new Map(follower.preview(new Map([['c', body.pose]]), new Map()).map((n) => [n.id as string, n.pose]));
      scene.applyBatch(follower.finish([coreOps.setPose({ id: 'c', from, to: body.pose })], 'Resize')!, 'Resize', scene);
      for (const { id, pose } of fresh.filter((s) => s.parent === 'c')) {
        for (const at of [live.get(id!), scene.get(id as never)!.pose] as Box[]) {
          for (const key of ['x', 'y', 'width', 'height'] as const) expect(at[key]).toBeCloseTo(pose[key]);
        }
      }
      const traitAt = (data: unknown) => (data as { diagram: DiagramNode }).diagram;
      const read = (data: unknown) => portsOf({ id: 'c', kind: 'mark', data }, body.pose);
      const ports = read(scene.get('c' as never)!.data);
      for (const [i, port] of read(body.data).entries()) {
        expect(ports[i]!.point.x).toBeCloseTo(port.point.x);
        expect(ports[i]!.point.y).toBeCloseTo(port.point.y);
        expect(ports[i]!.normal!.y).toBeCloseTo(port.normal!.y);
      }
      const rules = bodyRules(traitAt(scene.get('c' as never)!.data), body.pose);
      expect(rules).toEqual(bodyRules(traitAt(body.data), body.pose));
      expect(rules).toHaveLength(own.rows!.filter((r) => r.kind === 'divider').length);
    });
  });
});
