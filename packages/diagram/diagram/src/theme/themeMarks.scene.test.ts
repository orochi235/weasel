import { createScene, type RectPose } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { withDiagramRegistry } from '../edge';
import { diagramScene } from '../fromData';
import { applyDiagramTheme, diagramFontSizeOf, diagramTextEditable, setDiagramColor, setDiagramFontSize } from './applyTheme';
import { colorOf } from './themeFixture';
import { DIAGRAM_THEMES } from './themes';

const paper = DIAGRAM_THEMES.paper!;
const blueprint = DIAGRAM_THEMES.blueprint!;
const path = 'M0 0L1 1';
const at = { u: 0.5, v: 0.5 };

function markedScene() {
  const initial = diagramScene({ nodes: [{ id: 'a', rows: [{ kind: 'slot', id: 'slot', height: 20 }],
    marks: [{ d: path, strokeWidth: 3, dash: [2, 4], opacity: 0.5 }, { d: path, stroke: paper.roles.default!.stroke },
      { text: 'Note', at }, { text: 'Own', at, color: paper.roles.default!.text }],
  }], edges: [] }, { theme: paper });
  return createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial, registry: withDiagramRegistry() });
}

it.each(['a/slot', 'a/mark:0'])('rethemes the inherited outline of %s', (id) => {
  const scene = markedScene();
  const before = (scene.get(id as never)!.data as { stroke: { paint: object } }).stroke;
  applyDiagramTheme(scene, blueprint);
  expect(colorOf(scene, id, 'stroke')).toBe(blueprint.roles.default!.stroke);
  expect(scene.get(id as never)!.data).toMatchObject({ stroke: { ...before, paint: { ...before.paint, color: blueprint.roles.default!.stroke } } });
  expect(colorOf(scene, 'a/mark:1', 'stroke')).toBe(paper.roles.default!.stroke);
});

it('keeps an explicit text mark color even when it matched the old theme', () => {
  const scene = markedScene();
  applyDiagramTheme(scene, blueprint);
  expect(colorOf(scene, 'a/mark:2', 'fill')).toBe(blueprint.roles.default!.text);
  expect(colorOf(scene, 'a/mark:3', 'fill')).toBe(paper.roles.default!.text);
});

it('recolors inherited legacy and current marks when their owner is edited', () => {
  const scene = markedScene();
  const old = scene.get('a/mark:0' as never)!.data as { diagram: { mark: object; ownStyle?: unknown } };
  scene.update('a/mark:0' as never, { data: { ...old, diagram: { mark: old.diagram.mark } } });
  setDiagramColor(scene, ['a'], 'stroke', '#123456', { theme: paper });
  setDiagramColor(scene, ['a'], 'text', '#234567', { theme: paper });
  expect(colorOf(scene, 'a/slot', 'stroke')).toBe('#123456');
  expect(colorOf(scene, 'a/mark:0', 'stroke')).toBe('#123456');
  expect(colorOf(scene, 'a/mark:1', 'stroke')).toBe(paper.roles.default!.stroke);
  expect(colorOf(scene, 'a/mark:2', 'fill')).toBe('#234567');
  expect(colorOf(scene, 'a/mark:3', 'fill')).toBe(paper.roles.default!.text);
});

it('uses the authored stroke and text of a mark’s owner across a theme change', () => {
  const scene = markedScene();
  setDiagramColor(scene, ['a'], 'stroke', '#123456', { theme: paper });
  setDiagramColor(scene, ['a'], 'text', '#234567', { theme: paper });
  applyDiagramTheme(scene, blueprint, undefined, { from: paper });
  expect(colorOf(scene, 'a/slot', 'stroke')).toBe('#123456');
  expect(colorOf(scene, 'a/mark:0', 'stroke')).toBe('#123456');
  expect(colorOf(scene, 'a/mark:2', 'fill')).toBe('#234567');
});

it('leaves a text mark out of the text a shape sizes', () => {
  const scene = markedScene();
  const before = scene.get('a/mark:2' as never)!.data;
  expect(diagramTextEditable(scene, 'a', 'size')).toBe(false);
  expect(diagramFontSizeOf(scene, 'a')).toBeUndefined();
  setDiagramFontSize(scene, ['a'], 40);
  expect(scene.get('a/mark:2' as never)!.data).toEqual(before);
});
