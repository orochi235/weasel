import { createScene, type RectPose } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { withDiagramRegistry } from '../edge';
import { labelSize } from '../edgeLabel';
import { diagramScene } from '../fromData';
import { offPageTagLook, offPageTagSize, offPageTagSpec } from '../offPage/tag';
import { applyDiagramTheme, diagramStyleOf, setDiagramFontSize, setDiagramStyle } from './applyTheme';
import { AB, THEMED } from './themeFixture';
import { forkTheme, setThemeValue } from './themeEdit';
import { DIAGRAM_THEMES } from './themes';
import { DIAGRAM_THEME_KEY, type DiagramTheme } from './types';

const night = DIAGRAM_THEMES.night!;
const sized = (size: number) => setThemeValue(forkTheme(night), ['font', 'size'], size);
const labelSized = (size: number): DiagramTheme => ({ ...forkTheme(night), label: { ...night.label, font: { family: 'Label', size } } });
const TAG = `${AB}/offpage-from`;
const TEXT = 'Page 2 · A';

/** The themed fixture built in `theme`, with an off-page tag on its labeled connector. */
function sceneIn(theme: DiagramTheme) {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], initial: diagramScene(THEMED, { theme }) as never, registry: withDiagramRegistry(),
  });
  scene.add(offPageTagSpec(AB, 'from', TEXT, { ...offPageTagLook(theme), layer: 'main' }) as never);
  scene.doc.set(DIAGRAM_THEME_KEY, theme);
  return scene;
}
type Scene = ReturnType<typeof sceneIn>;
const data = (scene: Scene, id: string) =>
  scene.get(id as never)!.data as { text: string; style: { fontSize: number; fontFamily: string }; fill: { paint: { color: string } } };
const sizeOf = (scene: Scene, id: string) => data(scene, id).style.fontSize;
const boxOf = (scene: Scene, id: string) => {
  const { width, height } = scene.get(id as never)!.pose;
  return { width, height };
};

describe('text locked through a theme change', () => {
  it.each([['a row', 'c/1', 'c/1'], ['a body', 'c', 'c/1'], ['a label', `${AB}/label`, `${AB}/label`], ['a tag', TAG, TAG],
    ['a cluster heading', 'g/label', 'g/label']])(
    '%s takes the size a fresh build gives on the first apply after it is unlocked', (_, locked, text) => {
      const scene = sceneIn(night);
      const built = sizeOf(scene, text);
      scene.setLocked(locked as never, true);
      applyDiagramTheme(scene, sized(16));
      expect(sizeOf(scene, text)).toBe(built);
      scene.setLocked(locked as never, false);
      applyDiagramTheme(scene, sized(18));
      expect(sizeOf(scene, text)).toBe(sizeOf(sceneIn(sized(18)), text));
      scene.undo();
      expect(sizeOf(scene, text)).toBe(built);
      scene.redo();
      expect(sizeOf(scene, text)).toBe(built + 6);
    },
  );

  it('catches up when the same theme is applied again', () => {
    const scene = sceneIn(night);
    scene.setLocked('c' as never, true);
    applyDiagramTheme(scene, sized(18));
    scene.setLocked('c' as never, false);
    applyDiagramTheme(scene, sized(18));
    expect(sizeOf(scene, 'c/1')).toBe(18);
  });

  it('replays no old step once a size set by hand is given back to the theme', () => {
    const scene = sceneIn(night);
    setDiagramFontSize(scene, ['c'], 20);
    applyDiagramTheme(scene, sized(18));
    const c = scene.get('c' as never)!.data as { diagram: object };
    scene.update('c' as never, { data: { ...c, diagram: { ...c.diagram, ownFont: [] } } });
    applyDiagramTheme(scene, sized(19));
    expect(sizeOf(scene, 'c/1')).toBe(21);
  });
});

describe('a body with one row locked', () => {
  const rowsOf = (scene: Scene) => ['b/1', 'b/2'].map((id) => ({ size: sizeOf(scene, id), pose: scene.get(id as never)!.pose }));

  it('keeps every row its size through a theme, colors the rest, and catches up once unlocked', () => {
    const scene = sceneIn(night);
    const before = rowsOf(scene);
    scene.setLocked('b/1' as never, true);
    const next = { ...sized(32), roles: DIAGRAM_THEMES.paper!.roles };
    applyDiagramTheme(scene, next);
    expect(rowsOf(scene)).toEqual(before);
    expect(data(scene, 'b/2').fill.paint.color).toBe(next.roles.default!.text);
    scene.setLocked('b/1' as never, false);
    applyDiagramTheme(scene, next);
    expect(rowsOf(scene).map((r) => r.size)).toEqual([32, 32]);
  });

  it('is left as it is by a text size set by hand, with no size recorded as its own', () => {
    const scene = sceneIn(night);
    const before = rowsOf(scene);
    scene.setLocked('b/1' as never, true);
    setDiagramFontSize(scene, ['b'], 32);
    expect(rowsOf(scene)).toEqual(before);
    expect(diagramStyleOf(scene.get('b' as never)!)!.ownFont).toEqual([]);
  });
});

describe('the box of a label or tag', () => {
  it('fits a size set by hand, and undoes with it', () => {
    const scene = sceneIn(night);
    const id = `${AB}/label`;
    const before = { data: scene.get(id as never)!.data, box: boxOf(scene, id) };
    setDiagramFontSize(scene, [AB], 24);
    expect(boxOf(scene, id)).toEqual(labelSize('yes', { fontSize: 24 }));
    scene.undo();
    expect({ data: scene.get(id as never)!.data, box: boxOf(scene, id) }).toEqual(before);
  });

  it('is the one it is built with in a theme of another label size', () => {
    const scene = sceneIn(night);
    const measure = (text: string, style: { fontSize?: number }) => ({ width: text.length * style.fontSize! * 2, height: 3 });
    const next = labelSized(30);
    applyDiagramTheme(scene, next, undefined, { measure });
    expect(boxOf(scene, `${AB}/label`)).toEqual(labelSize('yes', { fontSize: 28 }, measure));
    expect(boxOf(scene, TAG)).toEqual(offPageTagSize(TEXT, { ...offPageTagLook(next), measure }));
  });
});

describe('a label font of 2 or less', () => {
  it.each([2, 1])('sets built and rethemed labels and tags at one size (%i), and comes back from it', (size) => {
    const small = labelSized(size);
    const built = sceneIn(small);
    const rethemed = sceneIn(night);
    applyDiagramTheme(rethemed, small);
    for (const id of [`${AB}/label`, TAG]) {
      expect(sizeOf(built, id)).toBe(1);
      expect(sizeOf(rethemed, id)).toBe(1);
    }
    applyDiagramTheme(built, night);
    applyDiagramTheme(rethemed, night);
    for (const id of [`${AB}/label`, TAG]) {
      expect(sizeOf(built, id)).toBe(10);
      expect(sizeOf(rethemed, id)).toBe(10);
    }
  });
});

describe('choosing a role for a split connector', () => {
  it('leaves its tags as they are, and a whole theme repaints them', () => {
    const scene = sceneIn(labelSized(14));
    scene.doc.set(DIAGRAM_THEME_KEY, night);
    const before = scene.get(TAG as never)!.data;
    setDiagramStyle(scene, [AB], 'accent');
    expect(scene.get(TAG as never)!.data).toBe(before);
    applyDiagramTheme(scene, DIAGRAM_THEMES.paper!);
    expect(data(scene, TAG).fill.paint.color).toBe(DIAGRAM_THEMES.paper!.label.fill);
  });
});

it('keeps a locked connector’s label and tag as drawn', () => {
  const scene = sceneIn(night);
  scene.setLocked(AB as never, true);
  const ids = [`${AB}/label`, TAG];
  const before = ids.map((id) => scene.get(id as never)!.data);
  applyDiagramTheme(scene, labelSized(28));
  expect(ids.map((id) => scene.get(id as never)!.data)).toEqual(before);
  scene.setLocked(AB as never, false);
  applyDiagramTheme(scene, labelSized(28));
  expect(ids.map((id) => sizeOf(scene, id))).toEqual([26, 26]);
});

it('remembers the original size of legacy rows held through several themes', () => {
  const scene = sceneIn(night);
  for (const id of ['b/1', 'b/2']) {
    const { themeFontSize: _, ...legacy } = scene.get(id as never)!.data as Record<string, unknown>;
    scene.update(id as never, { data: legacy });
  }
  scene.setLocked('b/1' as never, true);
  applyDiagramTheme(scene, sized(16));
  applyDiagramTheme(scene, sized(18));
  scene.setLocked('b/1' as never, false);
  applyDiagramTheme(scene, sized(20));
  const sizes = () => ['b/1', 'b/2'].map((id) => sizeOf(scene, id));
  expect(sizes()).toEqual([20, 20]);
  scene.undo();
  expect(sizes()).toEqual([12, 12]);
  scene.redo();
  expect(sizes()).toEqual([20, 20]);
});

it('catches up the ends of a connector held through a theme change', () => {
  const scene = sceneIn(night);
  const stroke = () => (scene.get(AB as never)!.data as { stroke: unknown }).stroke;
  const before = stroke();
  const next = { ...forkTheme(night), edge: { ...night.edge, markerStart: 'circle', markerEnd: null, trim: { start: 0.2, end: 0.8 } } } satisfies DiagramTheme;
  scene.setLocked(AB as never, true);
  applyDiagramTheme(scene, next);
  expect(stroke()).toEqual(before);
  scene.setLocked(AB as never, false);
  applyDiagramTheme(scene, next);
  const expected = (sceneIn(next).get(AB as never)!.data as { stroke: unknown }).stroke;
  expect(stroke()).toEqual(expected);
  scene.undo();
  expect(stroke()).toEqual(before);
  scene.redo();
  expect(stroke()).toEqual(expected);
});
