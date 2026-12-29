import { createScene, type RectPose } from '@weasel-js/core';
import { diagramAnchorOf } from '../clusterBox';
import { withDiagramRegistry } from '../edge';
import { describe, expect, it } from 'vitest';
import { applyDiagramTheme, diagramStyleOf, setDiagramColor, setDiagramFontSize, setDiagramStyle } from './applyTheme';
import { diagramScene } from '../fromData';
import { diagramThemeOf } from './resolve';
import { forkTheme, setThemeValue } from './themeEdit';
import { DIAGRAM_THEMES } from './themes';
import { DIAGRAM_THEME_KEY, type DiagramTheme } from './types';
import { AB, colorOf, themedScene } from './themeFixture';

const { blueprint, pastel } = DIAGRAM_THEMES as Record<string, DiagramTheme>;
const datas = (scene: ReturnType<typeof themedScene>) => scene.renderOrderNodes().map((n) => [n.id, n.data]);

const missingDefault = { ...blueprint!, roles: { task: blueprint!.roles.default! } };

it('rejects a missing default role before applying a theme', () => {
  const scene = themedScene();
  const before = datas(scene);
  expect(() => applyDiagramTheme(scene, missingDefault)).toThrow(RangeError);
  expect(datas(scene)).toEqual(before);
  expect(scene.doc.get(DIAGRAM_THEME_KEY)).toBeUndefined();
});

it('reports the missing default role when building an unstyled node', () => {
  expect(() => diagramScene({ nodes: [{ id: 'a', lines: ['A'] }], edges: [] }, { theme: missingDefault })).toThrow(/default/);
});

describe('applying a theme to a scene', () => {
  it('is one undo entry, which restores every color and the document value', () => {
    const scene = themedScene();
    const before = datas(scene);
    applyDiagramTheme(scene, blueprint!);
    expect(colorOf(scene, 'c', 'fill')).toBe(blueprint!.roles.default!.fill);
    expect(scene.doc.get(DIAGRAM_THEME_KEY)).toBe('blueprint');
    expect(diagramThemeOf(scene)).toBe(blueprint);
    expect(scene.undo()).toBe(true);
    expect(datas(scene)).toEqual(before);
    expect(scene.doc.get(DIAGRAM_THEME_KEY)).toBeUndefined();
    expect(scene.canUndo()).toBe(false);
  });

  it('saves a custom theme whole, so a reader without it still has it', () => {
    const scene = themedScene();
    const custom: DiagramTheme = { ...blueprint!, id: 'mine', name: 'Mine', page: '#000000' };
    applyDiagramTheme(scene, custom);
    expect(scene.doc.get(DIAGRAM_THEME_KEY)).toEqual(custom);
    expect(diagramThemeOf(scene).page).toBe('#000000');
  });
});

describe('setting a role', () => {
  it('names the role on the trait and recolors the shape, in one undo entry', () => {
    const scene = themedScene();
    applyDiagramTheme(scene, pastel!);
    setDiagramStyle(scene, ['c', AB], 'negative');
    expect(diagramStyleOf(scene.get('c' as never)!)?.role).toBe('negative');
    expect(colorOf(scene, 'c', 'fill')).toBe(pastel!.roles.negative!.fill);
    expect(colorOf(scene, AB, 'stroke')).toBe(pastel!.roles.negative!.stroke);
    scene.undo();
    expect(diagramStyleOf(scene.get('c' as never)!)?.role).toBeUndefined();
    expect(colorOf(scene, 'c', 'fill')).toBe(pastel!.roles.default!.fill);
  });

  it('gives back colors the author had set, so the role shows', () => {
    const scene = themedScene();
    setDiagramStyle(scene, ['b'], 'accent', { theme: pastel! });
    expect(colorOf(scene, 'b', 'fill')).toBe(pastel!.roles.accent!.fill);
    expect(diagramStyleOf(scene.get('b' as never)!)?.own).toEqual([]);
  });
});

describe('a color set by hand', () => {
  it('is kept through a theme change', () => {
    const scene = themedScene();
    setDiagramColor(scene, ['c'], 'stroke', '#ff00ff');
    expect(diagramStyleOf(scene.get('c' as never)!)?.own).toEqual(['stroke']);
    applyDiagramTheme(scene, blueprint!);
    expect(colorOf(scene, 'c', 'stroke')).toBe('#ff00ff');
    expect(colorOf(scene, 'c', 'fill')).toBe(blueprint!.roles.default!.fill);
  });

  it("colors a shape's text rows, and a connector's label", () => {
    const scene = themedScene();
    setDiagramColor(scene, ['c', AB], 'text', '#00ff00');
    for (const id of scene.childrenOf('c' as never)) expect(colorOf(scene, id, 'fill')).toBe('#00ff00');
    expect(colorOf(scene, `${AB}/label`, 'fill')).toBe('#00ff00');
    applyDiagramTheme(scene, blueprint!);
    expect(colorOf(scene, `${AB}/label`, 'fill')).toBe('#00ff00');
  });
});

describe('applying a theme over a locked node', () => {
  it('recolors the rest and leaves the locked shape, its rows and its size as they were', () => {
    const scene = themedScene();
    scene.setLocked('c' as never, true);
    const before = scene.get('c' as never)!;
    const row = scene.get('c/1' as never)!;
    applyDiagramTheme(scene, setThemeValue(forkTheme(blueprint!), ['font', 'size'], 20));
    expect(colorOf(scene, 'a', 'fill')).toBe(blueprint!.roles.accent!.fill);
    expect(scene.get('c' as never)).toEqual(before);
    expect(scene.get('c/1' as never)).toEqual(row);
    expect(scene.doc.get(DIAGRAM_THEME_KEY)).toEqual(expect.objectContaining({ id: expect.any(String) }));
  });
});

describe('a stroke color set by hand on a shape or connector drawn with none', () => {
  const strokeOf = (scene: ReturnType<typeof themedScene>, id: string) => (scene.get(id as never)!.data as { stroke?: unknown }).stroke;
  const unstroked = (ids: string[]) => {
    const scene = themedScene();
    for (const id of ids) {
      const { stroke: _, ...data } = scene.get(id as never)!.data as Record<string, unknown>;
      scene.update(id as never, { data });
    }
    return scene;
  };

  it('takes the outline the next theme apply would give it', () => {
    const scene = unstroked(['c', AB]);
    setDiagramColor(scene, ['c', AB], 'stroke', '#ff0000', { theme: blueprint! });
    const set = [strokeOf(scene, 'c'), strokeOf(scene, AB)];
    applyDiagramTheme(scene, blueprint!);
    expect([strokeOf(scene, 'c'), strokeOf(scene, AB)]).toEqual(set);
    expect((set[0] as { width?: unknown }).width).toBeTypeOf('number');
  });
});

it('keeps current text families on a role change and authored families on a theme change', () => {
  const initial = diagramScene({
    nodes: [{ id: 'a', rows: [
      { kind: 'label', id: 'plain', text: 'Plain' },
      { kind: 'label', id: 'authored', text: 'Authored', style: { fontFamily: 'serif' } },
    ] }],
    edges: [],
  }, { font: { fontFamily: 'monospace', fontSize: 12 } });
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], initial, registry: withDiagramRegistry(),
  });
  const family = (id: string) => (scene.get(id as never)?.data as { style: { fontFamily: string } }).style.fontFamily;

  setDiagramStyle(scene, ['a'], 'accent');
  expect(family('a/plain')).toBe('monospace');
  expect(family('a/authored')).toBe('serif');

  applyDiagramTheme(scene, blueprint!);
  expect(family('a/plain')).toBe(blueprint!.font.family);
  expect(family('a/authored')).toBe('serif');
});

it('grows a body with a slot and restacks the rows below it', () => {
  const initial = diagramScene({ nodes: [{ id: 'node', rows: [
    { kind: 'header', id: 'title', text: 'Title' },
    { kind: 'slot', id: 'slot', height: 20 },
    { kind: 'label', id: 'caption', text: 'Caption' },
  ] }], edges: [] });
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], initial, registry: withDiagramRegistry(),
  });
  const pose = (id: string) => scene.get(id as never)!.pose;
  const before = { body: pose('node'), slot: pose('node/slot'), caption: pose('node/caption') };

  setDiagramFontSize(scene, ['node'], 32);

  expect(pose('node').height).toBeGreaterThan(before.body.height);
  expect(pose('node/slot').y).toBeGreaterThan(before.slot.y);
  expect(pose('node/caption').y).toBeGreaterThan(before.caption.y);
  expect(pose('node/caption').height).toBeGreaterThan(before.caption.height);
});

it('restacks a cluster heading when its font size changes', () => {
  const initial = diagramScene({
    nodes: [{ id: 'a', lines: ['A'] }],
    edges: [],
    clusters: [{ id: 'cluster', members: ['a'], label: 'Title', rows: [{ kind: 'label', text: 'Heading row' }] }],
  });
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }], initial, registry: withDiagramRegistry(),
  });
  const pose = (id: string) => scene.get(id as never)!.pose;
  const offset = () => diagramAnchorOf(scene.get('cluster/row:0' as never)!)!.offset!.y;
  const before = { member: pose('a'), title: pose('cluster/label'), row: pose('cluster/row:0'), offset: offset() };

  applyDiagramTheme(scene, { ...blueprint!, id: 'large', font: { ...blueprint!.font, size: 24 } });

  expect(pose('cluster/label').height).toBeGreaterThan(before.title.height);
  expect(pose('cluster/row:0').height).toBeGreaterThan(before.row.height);
  expect(offset()).toBeGreaterThan(before.offset);
  expect(pose('a').x).toBe(before.member.x);
  expect(pose('a').y).toBe(before.member.y);
});

it.each(['theme', 'manual'])('preserves row tracking on a %s size change', (edit) => {
  const theme = DIAGRAM_THEMES.paper!;
  const initial = diagramScene({ nodes: [{ id: 'node', rows: [
    { kind: 'label', id: 'tracked', text: 'Tracked', style: { tracking: 0.1 } },
  ] }], edges: [] }, { theme });
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial, registry: withDiagramRegistry() });
  const face = () => (scene.get('node/tracked' as never)!.data as { style: { fontSize: number; letterSpacing: number } }).style;
  const old = face();
  if (edit === 'theme') applyDiagramTheme(scene, { ...theme, font: { ...theme.font, size: 24 } }, undefined, { from: theme });
  else setDiagramFontSize(scene, ['node'], 24);
  expect(face().fontSize).toBe(24);
  expect(face().letterSpacing / face().fontSize).toBeCloseTo(old.letterSpacing / old.fontSize);
});
