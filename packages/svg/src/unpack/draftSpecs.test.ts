import {
  addOnPages, createPageRun, createScene, PATH_EFFECT_DERIVATIONS, pageIdOf, type RectPose,
} from '@weasel-js/core';
import { rectPath } from '@weasel-js/geom';
import { describe, expect, it } from 'vitest';
import { svgDraftSpecs } from './draftSpecs';
import type { SvgKitLeafData } from '../export/fromKit';
import { parseSvg } from '../read/parse';
import { svgNodesToKitDrafts, type SvgSceneDraft } from './unpack';

const TEXT = `<svg xmlns="http://www.w3.org/2000/svg">
  <g><rect x="10" y="10" width="20" height="20"/></g>
  <rect x="700" y="10" width="20" height="20"/>
</svg>`;

describe('svgDraftSpecs', () => {
  // The README's import: a paged scene takes the specs through addOnPages, which puts each root on its page.
  it('adds a document onto the pages it lands on', () => {
    const scene = createScene<SvgKitLeafData | Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    createPageRun(scene, [{ id: 'p1', width: 600, height: 800 }, { id: 'p2', width: 600, height: 800 }]);
    const drafts = svgNodesToKitDrafts(parseSvg(TEXT), () => scene.mintId());
    const ids = addOnPages(scene, svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition }));
    expect(ids.map((id) => pageIdOf(scene, id))).toEqual(['p1', 'p1', 'p2']);
  });
});

describe('svgDraftSpecs on live path effects', () => {
  const POSE = { x: 0, y: 0, width: 10, height: 10 };
  const leaf = (id: string, parentId: string | null = null): SvgSceneDraft<SvgKitLeafData> =>
    ({ kind: 'mark', id, parentId, pose: POSE, data: { path: rectPath(0, 0, 10, 10) } });
  const effect = (id: string, sources: string[], parentId: string | null = null): SvgSceneDraft<SvgKitLeafData> =>
    ({ kind: 'group', id, parentId, pose: POSE, data: {}, effect: { effect: { kind: 'tween', steps: 3 }, sources } });
  /** Each spec by id, as live (`fx`), a fallen-back group (`group`), or a leaf, and whether every dependency it names is a spec. */
  function open(drafts: SvgSceneDraft<SvgKitLeafData>[]) {
    const scene = createScene<SvgKitLeafData | Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const specs = svgDraftSpecs(drafts, { layer: 'main', composition: scene.composition, pathEffects: PATH_EFFECT_DERIVATIONS });
    const ids = new Set(specs.map((spec) => spec.id as string));
    const named = specs.flatMap((spec) => (Array.isArray(spec.dependsOn) ? spec.dependsOn as string[] : []));
    const as = Object.fromEntries(specs.map((spec) => [spec.id as string,
      (spec.data as { pathEffect?: unknown }).pathEffect !== undefined ? 'fx' : spec.kind === 'group' ? 'group' : 'leaf']));
    return { as, dangling: named.filter((id) => !ids.has(id)) };
  }

  it('opens an effect over a fallback path of an earlier live effect as its paths', () => {
    const { as, dangling } = open([leaf('a'), leaf('b'), effect('A', ['a', 'b']), leaf('P', 'A'), effect('B', ['P', 'a']), leaf('Q', 'B')]);
    expect(as).toEqual({ a: 'leaf', b: 'leaf', A: 'fx', B: 'group', Q: 'leaf' });
    expect(dangling).toEqual([]);
  });

  it('opens an effect over a path inside a later effect as its paths', () => {
    const { as, dangling } = open([leaf('a'), leaf('b'), effect('A', ['a', 'P']), leaf('R', 'A'), effect('B', ['a', 'b']), leaf('P', 'B')]);
    expect(as).toEqual({ a: 'leaf', b: 'leaf', A: 'group', R: 'leaf', B: 'fx' });
    expect(dangling).toEqual([]);
  });

  it('opens an effect live over a path of an effect that fell back to a group', () => {
    const { as, dangling } = open([leaf('a'), effect('B', ['a', 'gone']), leaf('P', 'B'), effect('A', ['a', 'P'])]);
    expect(as).toEqual({ a: 'leaf', B: 'group', P: 'leaf', A: 'fx' });
    expect(dangling).toEqual([]);
  });

  it('opens an effect live over an effect opened live before it', () => {
    const { as, dangling } = open([leaf('a'), leaf('b'), effect('A', ['a', 'b']), effect('C', ['A', 'b'])]);
    expect(as).toEqual({ a: 'leaf', b: 'leaf', A: 'fx', C: 'fx' });
    expect(dangling).toEqual([]);
  });

  it('gives a live effect the name and smallest size its group was written with, inside the group clipping it', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:wzs="urn:weasel-js:scene"><clipPath id="c"><rect width="5" height="5"/></clipPath>'
      + '<rect id="a" width="10" height="10"/><g clip-path="url(#c)" wzs:label="Edge" wzs:min-size="4 6" wzs:depends-on="[&quot;a&quot;]"'
      + ' wzs:effect="{&quot;kind&quot;:&quot;zigzag&quot;,&quot;size&quot;:4,&quot;ridges&quot;:3}"><path d="M0 0H9V9Z"/></g></svg>';
    let n = 0;
    const scene = createScene<SvgKitLeafData | Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const [, clip, live, ...rest] = svgDraftSpecs(svgNodesToKitDrafts(parseSvg(svg), () => `n${n++}`),
      { layer: 'main', composition: scene.composition, pathEffects: PATH_EFFECT_DERIVATIONS });
    expect(rest).toEqual([]);
    expect(clip).toMatchObject({ kind: 'group', clip: 'outline' });
    expect(live).toMatchObject({ parent: clip!.id, data: { pathEffect: { kind: 'zigzag' }, label: 'Edge', minSize: { width: 4, height: 6 } } });
  });

  it('opens nested effects with no path left, and a group of only those, as nothing, and keeps a group empty to begin with', () => {
    const group = (id: string): SvgSceneDraft<SvgKitLeafData> => ({ kind: 'group', id, parentId: null, pose: POSE, data: {} });
    const { as } = open([
      effect('A', ['gone']), effect('B', ['gone'], 'A'), group('G'), effect('C', ['gone'], 'G'), group('E'),
      effect('D', ['gone']), effect('F', ['gone'], 'D'), leaf('P', 'F'),
    ]);
    expect(as).toEqual({ E: 'group', D: 'group', F: 'group', P: 'leaf' });
  });
});
