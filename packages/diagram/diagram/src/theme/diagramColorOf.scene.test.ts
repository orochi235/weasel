import { describe, expect, it } from 'vitest';
import { createScene, type RectPose } from '@weasel-js/core';
import { withDiagramRegistry } from '../edge';
import { diagramScene } from '../fromData';
import { diagramColorOf, diagramFontSizeOf, diagramStyleOf, diagramTextEditable, setDiagramColor, setDiagramFontSize } from './applyTheme';
import { AB, BC, themedScene } from './themeFixture';

const headed = () => createScene<unknown, 'main', RectPose>({
  systemLayers: [{ id: 'main' }],
  initial: diagramScene({
    nodes: [{ id: 'n', rows: [{ kind: 'header', text: 'Title' }, { kind: 'label', text: 'one' }] }], edges: [],
  }, { layout: 'none' }) as never,
  registry: withDiagramRegistry(),
});

describe('diagramColorOf', () => {
  it("reads a header shape's text color from the rows a text color reaches, not its header", () => {
    const scene = headed();
    setDiagramColor(scene, ['n'], 'fill', '#0000ff');
    expect(diagramColorOf(scene, 'n', 'text')).not.toBe('#0000ff');
    setDiagramColor(scene, ['n'], 'text', '#ff0000');
    expect(diagramColorOf(scene, 'n', 'text')).toBe('#ff0000');
    expect(diagramColorOf(scene, 'n', 'fill')).toBe('#0000ff');
  });

  it('holds the text color set on a shape whose only text row is its header', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: diagramScene({ nodes: [{ id: 'n', rows: [{ kind: 'header', text: 'Title' }] }], edges: [] }, { layout: 'none' }) as never,
      registry: withDiagramRegistry(),
    });
    setDiagramColor(scene, ['n'], 'text', '#ff0000');
    expect(diagramColorOf(scene, 'n', 'text')).toBe('#ff0000');
  });

  it("reads a connector's label wherever its id puts it", () => {
    const scene = themedScene();
    const label = scene.get(`${AB}/label` as never)!;
    scene.remove(label.id);
    scene.add({ ...label, id: 'elsewhere' } as never);
    setDiagramColor(scene, [AB], 'text', '#00ff00');
    expect(diagramColorOf(scene, AB, 'text')).toBe('#00ff00');
  });

  it('reads nothing for a node that is not a shape or connector', () => {
    const scene = themedScene();
    expect(diagramColorOf(scene, `${AB}/label`, 'text')).toBeUndefined();
    expect(diagramFontSizeOf(scene, 'missing')).toBeUndefined();
  });
});

describe('diagramFontSizeOf', () => {
  it('reads the size setDiagramFontSize sets', () => {
    const scene = headed();
    setDiagramFontSize(scene, ['n'], 22);
    expect(diagramFontSizeOf(scene, 'n')).toBe(22);
  });
});

describe('a connector another node with no data depends on', () => {
  it('takes and reads a text size and color', () => {
    const scene = themedScene();
    scene.add({ id: 'bare', kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 1, height: 1 }, data: null, dependsOn: [AB] } as never);
    setDiagramFontSize(scene, [AB], 22);
    setDiagramColor(scene, [AB], 'text', '#00ff00');
    expect(diagramFontSizeOf(scene, AB)).toBe(22);
    expect(diagramColorOf(scene, AB, 'text')).toBe('#00ff00');
  });
});

describe('a text edit with no text to reach', () => {
  it('leaves an unlabeled connector alone, size and color, and says it has none', () => {
    const scene = themedScene();
    expect(diagramTextEditable(scene, BC, 'size')).toBe(false);
    expect(diagramTextEditable(scene, BC, 'color')).toBe(false);
    expect(diagramTextEditable(scene, AB, 'size')).toBe(true);
    const before = scene.get(BC as never)!.data;
    setDiagramFontSize(scene, [BC], 24);
    setDiagramColor(scene, [BC], 'text', '#ff0000');
    expect(scene.get(BC as never)!.data).toBe(before);
    expect(diagramStyleOf(scene.get(BC as never)!)).toMatchObject({ own: [], ownFont: [] });
  });

  it('leaves a shape with no text unsized, and still holds a text color on it', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: diagramScene({ nodes: [{ id: 'n', rows: [] }], edges: [] }, { layout: 'none' }) as never,
      registry: withDiagramRegistry(),
    });
    expect(diagramTextEditable(scene, 'n', 'size')).toBe(false);
    expect(diagramTextEditable(scene, 'n', 'color')).toBe(true);
    setDiagramFontSize(scene, ['n'], 24);
    expect(diagramStyleOf(scene.get('n' as never)!)?.ownFont).toEqual([]);
    setDiagramColor(scene, ['n'], 'text', '#ff0000');
    expect(diagramColorOf(scene, 'n', 'text')).toBe('#ff0000');
  });

  it('answers false for a node that is not a shape or connector', () => {
    const scene = themedScene();
    expect(diagramTextEditable(scene, `${AB}/label`, 'color')).toBe(false);
    expect(diagramTextEditable(scene, 'missing', 'size')).toBe(false);
  });
});
