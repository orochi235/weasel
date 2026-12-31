import { asNodeId } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { fitMarksToContent } from './markContent';
import { createMarkStore, loadAnnotations } from '../records/store';
import type { AnnotationTargetInfo, FracPoint } from '../types';

const at = (width: number, height = width): AnnotationTargetInfo[] => [
  { id: 't', content: { width, height } },
];
const CENTER = { x: 0.5, y: 0.5, width: 0, height: 0 };

it("keeps a mark's fractions when its target's content box changes", () => {
  let targets = at(400);
  const store = createMarkStore({ targets: () => targets });
  const id = store.add({ target: 't', kind: 'point', frac: CENTER });
  targets = at(800);
  expect(store.get(id)?.frac).toEqual(CENTER);
  store.update(id, { title: 'still centered' });
  expect(store.openScene('t').get(asNodeId(id.slice(2)))?.pose).toMatchObject({ x: 400, y: 400 });

  const reloaded = loadAnnotations(JSON.parse(JSON.stringify(store.toJSON())), () => at(200));
  expect(reloaded.get(id)?.frac).toEqual(CENTER);
});

it('takes the first box it knows as the one a save made before boxes were recorded is in', () => {
  const store = createMarkStore({ targets: () => at(400) });
  const id = store.add({ target: 't', kind: 'point', frac: CENTER });
  const saved = store.toJSON() as { scenes: Record<string, { doc?: unknown }> };
  for (const scene of Object.values(saved.scenes)) delete scene.doc;
  let targets = at(400);
  const old = loadAnnotations(JSON.parse(JSON.stringify(saved)), () => targets);
  targets = at(1000, 500);
  expect(old.get(id)?.frac).toEqual(CENTER);
});

const LINE: FracPoint[] = [
  { x: 0.1, y: 0.6 },
  { x: 0.6, y: 0.2 },
];

it("moves a legacy line's vertices with a drag made on the canvas after its target laid out", () => {
  let targets = at(0);
  const legacy = {
    version: 1,
    scenes: {
      t: {
        version: 1,
        systemLayers: [{ id: 'marks' }],
        nodes: [
          {
            id: 'n1',
            kind: 'mark',
            layer: 'marks',
            pose: { x: 10, y: 20, width: 50, height: 40 },
            data: { target: 't', kind: 'line', points: LINE },
          },
        ],
      },
    },
  };
  const store = loadAnnotations(legacy, () => targets);
  targets = at(100);
  const scene = store.openScene('t');
  // What the pane does once the target reports its box, before it takes a press.
  fitMarksToContent(scene, { width: 100, height: 100 });
  scene.setPose(asNodeId('n1'), { x: 30, y: 20, width: 50, height: 40 });
  const points = store.get('t/n1')?.points ?? [];
  expect(points.map((p) => [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100])).toEqual([
    [0.3, 0.6],
    [0.8, 0.2],
  ]);
});

it("undoes and redoes a move made before its target's content box changed, keeping the box's fractions", () => {
  let targets = at(400);
  const store = createMarkStore({ targets: () => targets });
  const id = store.add({ target: 't', kind: 'point', frac: CENTER });
  const scene = store.openScene('t');
  const node = asNodeId(id.slice(2));
  scene.setPose(node, { ...(scene.get(node)?.pose ?? CENTER), x: 100, y: 100 });
  targets = at(800);
  // What the pane does when its target lays out at the new size.
  fitMarksToContent(scene, { width: 800, height: 800 });
  expect(store.get(id)?.frac).toMatchObject({ x: 0.25, y: 0.25 });
  store.undo();
  expect(store.get(id)?.frac).toMatchObject({ x: 0.5, y: 0.5 });
  expect(scene.get(node)?.pose).toMatchObject({ x: 400, y: 400 });
  store.redo();
  expect(store.get(id)?.frac).toMatchObject({ x: 0.25, y: 0.25 });
});
