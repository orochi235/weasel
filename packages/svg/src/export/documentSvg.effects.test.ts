/** A live path effect through `exportDocumentSvg` and back, and where an export draws its parts. */
import { describe, expect, it } from 'vitest';
import {
  derivedDepOf, PATH_EFFECT_DERIVATIONS, pathEffectNode, pathEffectParts, type PathEffect,
} from '@weasel-js/core';
import { boundsOfPath, rectPath, type Path } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { solidFill } from '@weasel-js/paint';
import { parseSvg } from '../read/parse';
import { exportRegionSvg } from './regionSvg';
import { contentOf, id, pagedScene, reopened, saved, type DocScene, type DocSpec } from '../testing/documentScene';

const PAGES = [{ id: 'p1', width: 400, height: 300 }];

const box = (nodeId: string, x: number, color: string, parent: string | null = null): DocSpec => ({
  id: id(nodeId), kind: 'mark', layer: 'main', parent: parent as NodeId | null,
  pose: { x, y: 0, width: 40, height: 40 }, data: { path: rectPath(0, 0, 40, 40), fill: solidFill(color) },
});

const effect = (nodeId: string, fx: PathEffect, sources: string[], parent: string | null = null): DocSpec => ({
  ...pathEffectNode(fx, sources.map(id), 'main', PATH_EFFECT_DERIVATIONS), id: id(nodeId), parent: parent as NodeId | null,
} as DocSpec);

const withTween = (steps = 3) => pagedScene(PAGES, [box('a', 0, '#ff0000'), effect('fx', { kind: 'tween', steps }, ['a', 'b']), box('b', 300, '#0000ff')]);

const effectsIn = (scene: DocScene) => contentOf(scene).filter((n) => n!.data?.pathEffect !== undefined);

function liveParts(scene: DocScene) {
  const node = effectsIn(scene)[0]!;
  return pathEffectParts(node, (node.dependsOn as NodeId[]).map((d) => derivedDepOf(scene, d))) ?? [];
}

const pathsIn = (svg: string): Path[] => {
  const walk = (n: { kind: string; path?: Path; children?: unknown[] }): Path[] =>
    n.kind === 'path' ? [n.path!] : ((n.children ?? []) as never[]).flatMap(walk);
  return parseSvg(svg).nodes.flatMap(walk as never);
};

describe('a path effect in a saved document', () => {
  it('is written as the paths it shows, and reopens live over its own sources', async () => {
    const svg = await saved(withTween());
    expect(pathsIn(svg)).toHaveLength(5);
    const back = reopened(svg);
    const [node] = effectsIn(back);
    expect(node!.data.pathEffect).toEqual({ kind: 'tween', steps: 3 });
    expect(contentOf(back)).toHaveLength(3);
    expect(liveParts(back)).toHaveLength(3);
    const [, b] = node!.dependsOn as NodeId[];
    const before = liveParts(back)[2]!.path;
    back.setPose(b!, { x: 300, y: 200, width: 40, height: 40 });
    expect(liveParts(back)[2]!.path).not.toEqual(before);
  });

  it('reopens an unlimited repeat as a live effect', async () => {
    const repeat = { kind: 'repeatAlong', spacing: 8, count: Infinity } as const;
    const scene = pagedScene(PAGES, [
      box('a', 0, '#ff0000'), effect('fx', repeat, ['a', 'spine']), box('spine', 100, '#0000ff'),
    ]);
    const back = reopened(await saved(scene));
    expect(effectsIn(back)[0]?.data.pathEffect).toEqual(repeat);
    expect(liveParts(back).map(({ path }) => path)).toEqual(liveParts(scene).map(({ path }) => path));
  });

  it('reopens recording the same source as found hidden, under the id it opened with', async () => {
    const hiding = { kind: 'tween', steps: 3, hideSources: true, foundHidden: ['b'] } as const;
    const scene = pagedScene(PAGES, [box('a', 0, '#ff0000'), effect('fx', hiding, ['a', 'b']), box('b', 300, '#0000ff')]);
    const svg = await saved(scene);
    expect(svg).toContain('foundHidden&quot;:[1]');
    const [node] = effectsIn(reopened(svg));
    expect(node!.data.pathEffect).toMatchObject({ foundHidden: [(node!.dependsOn as NodeId[])[1]] });
  });

  it('keeps its name', async () => {
    const scene = withTween();
    scene.update(id('fx'), { data: { ...scene.get(id('fx'))!.data, label: 'Blend' } });
    expect(effectsIn(reopened(await saved(scene)))[0]!.data).toMatchObject({ label: 'Blend' });
  });

  it('opens as plain paths when its sources were not written with it', async () => {
    const back = reopened(await saved(withTween(), { roots: ['fx'] }), pagedScene(PAGES));
    expect(effectsIn(back)).toEqual([]);
    const [group] = contentOf(back);
    expect(back.childrenOf(group!.id)).toHaveLength(3);
  });

  it('reopens live though it paints nothing, and opens as nothing alone', async () => {
    const scene = withTween(0);
    expect(effectsIn(reopened(await saved(scene)))).toHaveLength(1);
    expect(contentOf(reopened(await saved(scene, { roots: ['fx'] }), pagedScene(PAGES)))).toEqual([]);
  });

  it('is drawn where the canvas draws it inside a group that is a frame, in a document and in a region', async () => {
    const scene = pagedScene([{ id: 'p1', width: 400, height: 400 }], [
      { kind: 'group', id: id('g'), layer: 'main', parent: null, pose: { x: 200, y: 200, width: 150, height: 150 }, data: {} },
      box('a', 0, '#ff0000', 'g'), effect('fx', { kind: 'tween', steps: 3 }, ['a', 'b'], 'g'), box('b', 100, '#0000ff', 'g'),
    ]);
    for (const svg of [await saved(scene), await exportRegionSvg(scene, { x: 0, y: 0, width: 400, height: 400 })]) {
      const lefts = pathsIn(svg).map((p) => boundsOfPath(p).x);
      expect(lefts).toHaveLength(5);
      for (const x of lefts) expect(x).toBeGreaterThanOrEqual(200);
    }
  });
});

describe('a path effect\'s sources on reopen', () => {
  const roughen: PathEffect = { kind: 'roughen', size: 4, seed: 1 };

  it('opens as the paths it was written as where it names fewer sources than its kind reads', async () => {
    const svg = await saved(pagedScene(PAGES, [box('a', 0, '#ff0000'), effect('fx', roughen, ['a'])]));
    const back = reopened(svg.replace(/depends-on="[^"]*"/, 'depends-on="[]"'));
    expect(effectsIn(back)).toEqual([]);
    const group = contentOf(back).find((n) => n!.kind === 'group')!;
    expect(back.childrenOf(group.id)).toHaveLength(1);
  });

  it('keeps the drawn paths when a required effect parameter is missing', async () => {
    const scene = pagedScene(PAGES, [box('a', 0, '#ff0000'), effect('fx', { kind: 'zigzag', size: 2 }, ['a'])]);
    const svg = await saved(scene);
    const back = reopened(svg.replace(/wzs:effect="[^"]*"/, 'wzs:effect="{&quot;kind&quot;:&quot;zigzag&quot;}"'));
    expect(effectsIn(back)).toEqual([]);
    const group = contentOf(back).find((node) => node!.kind === 'group')!;
    expect(back.childrenOf(group.id)).toHaveLength(1);
  });

  it('reopens live over another live effect', async () => {
    const scene = pagedScene(PAGES, [
      box('a', 0, '#ff0000'), effect('fx', roughen, ['a']), effect('fx2', { kind: 'zigzag', size: 2 }, ['fx']),
    ]);
    const back = reopened(await saved(scene));
    const [first, second] = effectsIn(back);
    expect(second!.data.pathEffect).toMatchObject({ kind: 'zigzag' });
    expect(second!.dependsOn).toEqual([first!.id]);
  });
});
