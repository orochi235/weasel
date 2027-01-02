import { describe, expect, it } from 'vitest';
import { themeWrites, type ThemedScene } from './themeWrites';
import { DIAGRAM_THEMES } from './themes';
import { AB, BC, themedScene } from './themeFixture';
import { offPageTagLook, offPageTagSpec } from '../offPage/tag';
import { themeLabelStyle } from './resolve';
import { stencilInsertOps } from '../stencil';
import { ORG_STENCILS } from '../stencils/org';
import type { DiagramStencil } from '../stencil';

const blueprint = DIAGRAM_THEMES.blueprint!;
type Painted = { fill?: { paint: { color: string } }; stroke?: { paint: { color: string } }; style?: { fontFamily: string; fontSize: number } };
const writesOf = (ids?: ReadonlySet<string>) => {
  const scene = themedScene();
  return { scene, writes: themeWrites(scene as unknown as ThemedScene, blueprint, ids) as Map<string, Painted> };
};

describe('themeWrites', () => {
  it('colors a shape by its role, and one naming none by the default role', () => {
    const { writes } = writesOf();
    expect(writes.get('a')!.fill!.paint.color).toBe(blueprint.roles.accent!.fill);
    expect(writes.get('a')!.stroke!.paint.color).toBe(blueprint.roles.accent!.stroke);
    expect(writes.get('c')!.fill!.paint.color).toBe(blueprint.roles.default!.fill);
  });

  it('leaves a color the author set by hand, and still writes the rest', () => {
    const { writes } = writesOf();
    expect(writes.get('b')!.fill!.paint.color).toBe('#123456');
    expect(writes.get('b')!.stroke!.paint.color).toBe(blueprint.roles.default!.stroke);
  });

  it("sets each text row in its shape's text color and the theme's family, keeping the row's size", () => {
    const { scene, writes } = writesOf();
    const rows = scene.childrenOf('b' as never);
    expect(rows.length).toBe(2);
    for (const id of rows) {
      const before = scene.get(id)!.data as Painted;
      const row = writes.get(id)!;
      expect(row.fill!.paint.color).toBe(blueprint.roles.default!.text);
      expect(row.style!.fontFamily).toBe(blueprint.font.family);
      expect(row.style!.fontSize).toBe(before.style!.fontSize);
    }
  });

  it("keeps what a stencil set across a theme change: a Vacancy card's dash", () => {
    const scene = themedScene();
    const vacancy = ORG_STENCILS.find((s) => s.id === 'vacancy') as DiagramStencil;
    const paper = DIAGRAM_THEMES.paper!;
    let n = 0;
    const { id, ops } = stencilInsertOps(vacancy, { x: 0, y: 0, width: 0, height: 0 }, { layer: 'main', newId: () => `v${++n}` });
    for (const op of ops) scene.add((op.args as { node: never }).node);
    const stroke = (data: unknown) => (data as { stroke?: { dash?: number[] } }).stroke;
    expect(stroke(scene.get(id as never)!.data)?.dash).toEqual([6, 4]);
    const written = themeWrites(scene as unknown as ThemedScene, blueprint, new Set([id]), paper).get(id);
    expect(stroke(written ?? scene.get(id as never)!.data)?.dash).toEqual([6, 4]);
  });

  it('recolors connectors and their labels', () => {
    const { writes } = writesOf();
    expect(writes.get(AB)!.stroke!.paint.color).toBe(blueprint.edge.stroke);
    expect(writes.get(BC)!.stroke!.paint.color).toBe(blueprint.edge.stroke);
    expect(writes.get(`${AB}/label`)!.fill!.paint.color).toBe(blueprint.label.fill);
  });

  it('colors an off-page tag\'s text as a label and its box as the page, in the label face', () => {
    const scene = themedScene();
    const night = DIAGRAM_THEMES.night!;
    scene.add(offPageTagSpec(AB, 'from', 'Page 2 · A', { ...offPageTagLook(night), layer: 'main' }) as never);
    const tag = (themeWrites(scene as unknown as ThemedScene, blueprint) as Map<string, Painted & { background?: { paint: { color: string } } }>)
      .get(`${AB}/offpage-from`)!;
    expect(tag.fill!.paint.color).toBe(blueprint.label.fill);
    expect(tag.background!.paint.color).toBe(blueprint.page);
    expect(tag.style!.fontFamily).toBe(themeLabelStyle(blueprint).fontFamily);
    expect(themeWrites(scene as unknown as ThemedScene, blueprint, new Set(['a'])).has(`${AB}/offpage-from`)).toBe(false);
  });

  it('moves an off-page tag\'s size by as much as the label size moves', () => {
    const scene = themedScene();
    const night = DIAGRAM_THEMES.night!;
    scene.add(offPageTagSpec(AB, 'from', 'Page 2 · A', { ...offPageTagLook(night), layer: 'main' }) as never);
    const size = (scene.get(`${AB}/offpage-from` as never)!.data as Painted).style!.fontSize!;
    const bigger = { ...night, font: { ...night.font, size: night.font.size + 4 } };
    const step = themeLabelStyle(bigger).fontSize - themeLabelStyle(night).fontSize;
    const tag = (themeWrites(scene as unknown as ThemedScene, bigger, undefined, night) as Map<string, Painted>).get(`${AB}/offpage-from`)!;
    expect(step).not.toBe(0);
    expect(tag.style!.fontSize).toBe(size + step);
  });

  it('recolors a cluster box as a container, and its title in the container text color', () => {
    const { writes } = writesOf();
    expect(writes.get('g')!.fill!.paint.color).toBe(blueprint.container.fill);
    expect(writes.get('g')!.stroke!.paint.color).toBe(blueprint.container.stroke);
    expect(writes.get('g/label')!.fill!.paint.color).toBe(blueprint.container.text);
  });

  it('given ids, writes only those shapes and what belongs to them', () => {
    const { scene, writes } = writesOf(new Set(['a']));
    expect([...writes.keys()].sort()).toEqual(['a', ...scene.childrenOf('a' as never)].sort());
  });

  it('moves a connector\'s end markers to the theme\'s where they are still the old theme\'s', () => {
    const night = DIAGRAM_THEMES.night!;
    const plain = { ...night, edge: { ...night.edge, markerEnd: null } };
    const scene = themedScene();
    const bc = scene.get(BC as never)!.data as { stroke: Record<string, unknown> };
    scene.update(BC as never, { data: { ...bc, stroke: { ...bc.stroke, markerEnd: 'arrow-open' } } });
    const writes = themeWrites(scene as unknown as ThemedScene, plain, undefined, night) as Map<string, { stroke: Record<string, unknown> }>;
    expect(writes.get(AB)!.stroke).not.toHaveProperty('markerEnd');
    expect(writes.get(BC)?.stroke.markerEnd ?? 'arrow-open').toBe('arrow-open');
  });

  it('writes nothing a second time', () => {
    const scene = themedScene();
    for (const [id, data] of themeWrites(scene as unknown as ThemedScene, blueprint)) scene.update(id as never, { data });
    expect(themeWrites(scene as unknown as ThemedScene, blueprint).size).toBe(0);
  });
});
