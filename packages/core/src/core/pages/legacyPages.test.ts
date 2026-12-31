import { describe, expect, it } from 'vitest';
import { createScene } from '../scene/scene';
import type { AddNodeSpec } from '../scene/types';
import type { NodeId } from '@weasel-js/routing';
import { adoptLegacyPages } from './legacyPages';
import { addPage, setPages } from './pageEdits';
import { composeWorldPose } from '../scene/posing/composePose';
import { scenePoseAdapter } from '../scene/store/scenePoseAdapter';
import { addOnPages, placeOnPages } from './placeOnPages';
import { PAGES_DOC_KEY, type PagesDoc } from './pageEdits';
import { createPageRun, pageNodeOf, pageIdOf, pageRunOf, placedPagesOf } from './pageNodes';

type Pose = { x: number; y: number; width: number; height: number };

const TWO: PagesDoc = {
  pages: [{ id: 'a', width: 100, height: 50 }, { id: 'b', width: 100, height: 50, name: 'Back' }],
  layout: { direction: 'row', gap: 10 },
};

type Spec = AddNodeSpec<{ n: string }, 'l', Pose>;

const rect = (id: string, x: number, width = 10): Spec => ({
  id: id as NodeId, kind: 'mark', layer: 'l', pose: { x, y: 5, width, height: 10 }, data: { n: id },
});

/** A scene as a load leaves it: its nodes and the pages doc, and no history. */
const load = (initial: Spec[]) =>
  createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }], doc: { [PAGES_DOC_KEY]: TWO }, initial });

describe('adoptLegacyPages', () => {
  it('gives a page whose id a content node holds a node id of its own', () => {
    const scene = load([rect('b', 115), rect('onA', 5)]);
    expect(adoptLegacyPages(scene)).toBe(true);
    const back = pageNodeOf(scene, 'b')!;
    expect(back).not.toBe('b');
    expect(scene.get(back)!.page).toEqual({ id: 'b', name: 'Back' });
    expect(scene.get('b' as NodeId)!.parent).toBe(back);
    expect(pageIdOf(scene, 'b' as NodeId)).toBe('b');
    expect(scene.get('onA' as NodeId)!.parent).toBe('a');
  });

  it('turns a pages doc into page nodes and moves each root into its page', () => {
    const scene = load([rect('onB', 115)]);
    const onB = 'onB' as NodeId;
    expect(scene.historyEntries()).toEqual([]);
    expect(adoptLegacyPages(scene)).toBe(true);
    expect(scene.get(onB)!.parent).toBe('b');
    expect(scene.get(onB)!.pose.x).toBe(5);
    expect(scene.get('b' as NodeId)!.page).toEqual({ name: 'Back' });
    expect(scene.get(pageRunOf(scene)!)!.pageRun).toEqual({ direction: 'row', gap: 10 });
    expect(scene.doc.get(PAGES_DOC_KEY)).toBeUndefined();
    expect(scene.historyEntries()).toEqual([]);
  });

  it('converts inside a caller\'s batch, rebasing against pages already in place', () => {
    const scene = load([rect('onB', 115)]);
    scene.batch('Open', () => {
      adoptLegacyPages(scene);
      expect(scene.get('onB' as NodeId)!.pose.x).toBe(5);
    });
    expect(scene.get('onB' as NodeId)!.pose.x).toBe(5);
    expect(scene.get('onB' as NodeId)!.parent).toBe('b');
  });

  it('drops a pages doc left beside an existing page run', () => {
    const scene = load([]);
    adoptLegacyPages(scene);
    scene.untracked(() => scene.doc.set(PAGES_DOC_KEY, TWO));
    expect(adoptLegacyPages(scene)).toBe(false);
    expect(scene.doc.get(PAGES_DOC_KEY)).toBeUndefined();
  });

  it('refuses a pages doc that is not one, naming what is wrong and changing nothing', () => {
    const bad = (value: unknown) =>
      createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }], doc: { [PAGES_DOC_KEY]: value } });
    for (const [value, what] of [
      [{}, /has no list of pages/],
      [{ pages: 'x' }, /has no list of pages/],
      [{ pages: [{ id: 'a', width: 1 }] }, /page "a" without a finite size/],
      [{ pages: [{ id: 'a', width: 1, height: 1, name: 7 }] }, /page "a" with a name that is not a string/],
      [{ pages: [{ id: 'a', width: 1, height: 1, meta: 'x' }] }, /page "a" with a meta that is not an object/],
      [{ pages: [{ id: 'a', width: 1, height: 1 }, { id: 'a', width: 1, height: 1 }] }, /core:pages value has page id "a" twice/],
      [{ pages: [], layout: { align: 'middle' } }, /has a layout that has an `align`/],
      [{ pages: [], layout: { gap: '40' } }, /has a layout that has a `gap`/],
    ] as const) {
      const scene = bad(value);
      expect(() => adoptLegacyPages(scene)).toThrow(what);
      expect(pageRunOf(scene)).toBeNull();
      expect(scene.doc.get(PAGES_DOC_KEY)).toEqual(value);
    }
  });

  it('does nothing the second time', () => {
    const scene = load([]);
    expect(adoptLegacyPages(scene)).toBe(true);
    expect(adoptLegacyPages(scene)).toBe(false);
  });

  it('puts a root in the gap on the nearer page', () => {
    const scene = load([rect('gap', 102, 2)]);
    const inGap = 'gap' as NodeId;
    adoptLegacyPages(scene);
    expect(scene.get(inGap)!.parent).toBe('a');
    // Moved so 1 unit of it is on page a (0..100), not left clipped to nothing.
    expect(scene.get(inGap)!.pose.x).toBe(99);
  });

  it('moves a root wholly off every page onto the nearest one, its children with it', () => {
    const scene = load([
      { ...rect('far', 400), kind: 'group', pose: { x: 400, y: 300, width: 10, height: 10 } },
      { ...rect('kid', 2), parent: 'far' as NodeId, pose: { x: 2, y: 2, width: 2, height: 2 } },
    ]);
    adoptLegacyPages(scene);
    const far = scene.get('far' as NodeId)!;
    expect(far.parent).toBe('b');
    // Page b spans world (110..210, 0..50): 1 unit of the root is left on it.
    expect(far.pose).toMatchObject({ x: 99, y: 49 });
    expect(scene.get('kid' as NodeId)!.pose).toMatchObject({ x: 2, y: 2 });
  });

  it('puts a follower in the run', () => {
    const scene = load([rect('onA', 5), rect('onB', 115), {
      id: 'link' as NodeId, kind: 'mark', layer: 'l', pose: { x: 0, y: 0, width: 0, height: 0 }, data: { n: 'link' },
      dependsOn: ['onA' as NodeId, 'onB' as NodeId],
    }]);
    const link = 'link' as NodeId;
    adoptLegacyPages(scene);
    expect(scene.get(link)!.parent).toBe(pageRunOf(scene));
  });

  it('puts a follower of nodes all on one page on that page, in its slot', () => {
    const scene = load([rect('a1', 5), {
      id: 'mid' as NodeId, kind: 'mark', layer: 'l', pose: { x: 0, y: 0, width: 0, height: 0 }, data: { n: 'mid' },
      dependsOn: ['a1' as NodeId, 'a2' as NodeId],
    }, rect('a2', 50)]);
    adoptLegacyPages(scene);
    expect(scene.childrenOf('a' as NodeId)).toEqual(['a1', 'mid', 'a2']);
  });

  it('puts a follower of a follower where the one it follows goes, whichever comes first', () => {
    const follower = (id: string, deps: string[]): Spec => ({
      id: id as NodeId, kind: 'mark', layer: 'l', pose: { x: 0, y: 0, width: 0, height: 0 }, data: { n: id },
      dependsOn: deps as NodeId[],
    });
    const scene = load([rect('a1', 5), rect('a2', 50), follower('link', ['a1', 'a2']), follower('tag', ['link'])]);
    scene.untracked(() => scene.reorder('tag' as NodeId, 0));
    expect(scene.roots[0]).toBe('tag');
    adoptLegacyPages(scene);
    expect(scene.get('link' as NodeId)!.parent).toBe('a');
    expect(scene.get('tag' as NodeId)!.parent).toBe('a');
  });
});

describe('placeOnPages', () => {
  it('moves roots added to a paged scene onto their pages, inside the caller\'s undo entry', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    createPageRun(scene, TWO.pages, TWO.layout);
    scene.batch('Open', () => {
      for (const spec of [rect('onA', 5), rect('onB', 115)]) scene.add(spec);
      placeOnPages(scene, ['onA' as NodeId, 'onB' as NodeId]);
    });
    expect(scene.get('onB' as NodeId)!).toMatchObject({ parent: 'b', pose: { x: 5 } });
    expect(scene.get('onA' as NodeId)!).toMatchObject({ parent: 'a', pose: { x: 5 } });
    expect(scene.historyEntries().at(-1)!.label).toBe('Open');
    scene.undo();
    expect(scene.get('onB' as NodeId)).toBeUndefined();
  });

  it('puts a root on the page pageOf names, unmoved, and one naming no page the scene has by its bounds', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    createPageRun(scene, TWO.pages, TWO.layout);
    for (const spec of [rect('mostlyOnB', 95, 40), rect('nowhere', 115)]) scene.add(spec);
    const named: Record<string, string> = { mostlyOnB: 'a', nowhere: 'gone' };
    placeOnPages(scene, ['mostlyOnB' as NodeId, 'nowhere' as NodeId], { pageOf: (id) => named[id] });
    expect(scene.get('mostlyOnB' as NodeId)!).toMatchObject({ parent: 'a', pose: { x: 95 } });
    expect(scene.get('nowhere' as NodeId)!).toMatchObject({ parent: 'b', pose: { x: 5 } });
  });

  it('sends a follower by the follower rule whatever page pageOf names for it', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    createPageRun(scene, TWO.pages, TWO.layout);
    for (const spec of [rect('b1', 115), rect('b2', 150)]) scene.add(spec);
    scene.add({
      id: 'link' as NodeId, kind: 'mark', layer: 'l', pose: { x: 0, y: 0, width: 0, height: 0 }, data: { n: 'link' },
      dependsOn: ['b1' as NodeId, 'b2' as NodeId],
    });
    placeOnPages(scene, ['b1', 'b2', 'link'] as NodeId[], { pageOf: (id) => (id === 'link' ? 'a' : undefined) });
    expect(scene.get('link' as NodeId)!.parent).toBe('b');
  });

  it('with the pasteboard on, leaves a root off every page where it is', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    createPageRun(scene, TWO.pages, { ...TWO.layout, pasteboard: true });
    for (const spec of [rect('gap', 102, 2), rect('onB', 115)]) scene.add(spec);
    placeOnPages(scene, ['gap' as NodeId, 'onB' as NodeId]);
    expect(scene.get('gap' as NodeId)!).toMatchObject({ parent: null, pose: { x: 102 } });
    expect(scene.get('onB' as NodeId)!).toMatchObject({ parent: 'b', pose: { x: 5 } });
  });

  it('leaves a scene without pages alone', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }], initial: [rect('r', 115)] });
    placeOnPages(scene, ['r' as NodeId]);
    expect(scene.get('r' as NodeId)!).toMatchObject({ parent: null, pose: { x: 115 } });
  });
});

describe('turning the pasteboard off', () => {
  it('puts what sits off every page on the nearest page, in the same undo entry', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    const run = createPageRun(scene, TWO.pages, { ...TWO.layout, pasteboard: true });
    scene.add(rect('far', 400));
    const depth = scene.historyEntries().length;
    scene.setPageRun(run, { ...scene.get(run)!.pageRun!, pasteboard: false });
    expect(scene.get('far' as NodeId)!).toMatchObject({ parent: 'b', pose: { x: 99 } });
    expect(scene.historyEntries().length).toBe(depth + 1);
    scene.undo();
    expect(scene.get('far' as NodeId)!).toMatchObject({ parent: null, pose: { x: 400 } });
    expect(scene.get(run)!.pageRun!.pasteboard).toBe(true);
  });
});

describe('closing the pasteboard while changing the layout', () => {
  it('places by the new layout, keeping the world place, in one undo entry', () => {
    for (const layout of [{ direction: 'column' as const, gap: 10 }, { direction: 'column' as const, gap: 20 }]) {
      const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
      const run = createPageRun(scene, TWO.pages, { ...TWO.layout, pasteboard: true });
      // Below page a, off both pages side by side; inside b once the pages stack with `layout`.
      const art = scene.add({ ...rect('art', 5), pose: { x: 5, y: 50 + layout.gap + 5, width: 10, height: 10 } });
      const depth = scene.historyEntries().length;
      scene.setPageRun(run, { ...layout, pasteboard: false });
      expect(scene.get(art)!.parent).toBe('b');
      expect(scene.get(art)!.pose).toMatchObject({ x: 5, y: 5 });
      expect(placedPagesOf(scene).find((p) => p.id === 'b')).toMatchObject({ x: 0, y: 50 + layout.gap });
      expect(scene.historyEntries().length).toBe(depth + 1);
      scene.undo();
      expect(scene.get(art)!).toMatchObject({ parent: null, pose: { x: 5, y: 50 + layout.gap + 5 } });
      expect(placedPagesOf(scene).find((p) => p.id === 'b')).toMatchObject({ x: 110, y: 0 });
    }
  });

  it('puts the pages in their new places while a caller\'s batch is still open', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    const run = createPageRun(scene, TWO.pages, TWO.layout);
    scene.batch('Relayout', () => {
      scene.setPageRun(run, { direction: 'column', gap: 10 });
      expect(placedPagesOf(scene).find((p) => p.id === 'b')).toMatchObject({ x: 0, y: 60 });
    });
  });
});

describe('placing locked content on pages', () => {
  type Two = { n: string };
  const twoLayers = () => createScene<Two, 'paper' | 'ink', Pose>({ systemLayers: [{ id: 'paper' }, { id: 'ink' }] });
  const far = { id: 'far' as NodeId, kind: 'mark' as const, layer: 'ink' as const, pose: { x: 400, y: 5, width: 10, height: 10 }, data: { n: 'far' } };

  it('turning the pasteboard off moves a locked root on the pasteboard onto a page', () => {
    const scene = twoLayers();
    const run = createPageRun(scene, TWO.pages, { ...TWO.layout, pasteboard: true });
    scene.add(far);
    scene.setLocked(far.id, true);
    scene.setPageRun(run, { ...scene.get(run)!.pageRun!, pasteboard: false });
    expect(scene.get(far.id)!).toMatchObject({ parent: 'b', locked: true });
  });

  it('addPage on a Continuous scene moves a locked root, and one on a locked layer, onto the page', () => {
    for (const lock of ['node', 'layer'] as const) {
      const scene = twoLayers();
      scene.add(far);
      if (lock === 'node') scene.setLocked(far.id, true);
      else scene.setLayerLocked('ink', true);
      addPage(scene, { id: 'p', width: 100, height: 50 });
      expect(scene.get(far.id)!.parent).toBe('p');
    }
  });

  it('addPage succeeds with the pages\' layer locked', () => {
    const scene = twoLayers();
    createPageRun(scene, TWO.pages, TWO.layout);
    scene.setLayerLocked('paper', true);
    addPage(scene, { id: 'c', width: 100, height: 50 });
    expect(scene.childrenOf(pageRunOf(scene)!)).toEqual(['a', 'b', 'c']);
  });
});

describe('placing content from a layer below the pages', () => {
  type L = 'backdrop' | 'paper' | 'ink';
  const scene3 = () => createScene<{ n: string }, L, Pose>({ systemLayers: [{ id: 'backdrop' }, { id: 'paper' }, { id: 'ink' }] });

  it('raises a root on a locked backdrop below the pages\' layer onto that layer as the pasteboard closes', () => {
    const scene = scene3();
    const run = createPageRun(scene, TWO.pages, { ...TWO.layout, pasteboard: true, layer: 'paper' });
    const art = scene.add({ kind: 'mark', layer: 'backdrop', pose: { x: 400, y: 5, width: 10, height: 10 }, data: { n: 'art' } });
    scene.setLayerLocked('backdrop', true);
    scene.setPageRun(run, { ...scene.get(run)!.pageRun!, pasteboard: false });
    expect(scene.get(art)!).toMatchObject({ parent: 'b', layer: 'paper' });
    scene.undo();
    expect(scene.get(art)!).toMatchObject({ parent: null, layer: 'backdrop' });
  });

  it('raises only the descendants that would sit below their parent, and undoes in one step', () => {
    const scene = scene3();
    createPageRun(scene, TWO.pages, { ...TWO.layout, layer: 'paper' });
    scene.batch('Open', () => {
      const g = scene.add({ id: 'g' as NodeId, kind: 'group', layer: 'backdrop', pose: { x: 5, y: 5, width: 20, height: 20 }, data: { n: 'g' } });
      scene.add({ id: 'low' as NodeId, kind: 'mark', layer: 'backdrop', parent: g, pose: { x: 1, y: 1, width: 2, height: 2 }, data: { n: 'low' } });
      scene.add({ id: 'high' as NodeId, kind: 'mark', layer: 'ink', parent: g, pose: { x: 1, y: 1, width: 2, height: 2 }, data: { n: 'high' } });
      placeOnPages(scene, [g]);
    });
    expect(scene.get('g' as NodeId)!).toMatchObject({ parent: 'a', layer: 'paper' });
    expect(scene.get('low' as NodeId)!.layer).toBe('paper');
    expect(scene.get('high' as NodeId)!.layer).toBe('ink');
    scene.undo();
    expect(scene.get('g' as NodeId)).toBeUndefined();
  });

  it('leaves the layers of a root already at or above the pages\' layer alone', () => {
    const scene = scene3();
    createPageRun(scene, TWO.pages, { ...TWO.layout, layer: 'paper' });
    const art = scene.add({ kind: 'mark', layer: 'ink', pose: { x: 5, y: 5, width: 10, height: 10 }, data: { n: 'art' } });
    placeOnPages(scene, [art]);
    expect(scene.get(art)!).toMatchObject({ parent: 'a', layer: 'ink' });
  });
});

describe('settling followers once content lands', () => {
  const link = (id: string, deps: string[], parent?: string): Spec => ({
    id: id as NodeId, kind: 'mark', layer: 'l', pose: { x: 0, y: 0, width: 0, height: 0 }, data: { n: id },
    dependsOn: deps as NodeId[], ...(parent ? { parent: parent as NodeId } : {}),
  });
  const paged = (pasteboard = false) => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    const run = createPageRun(scene, [{ id: 'a', width: 100, height: 50 }], { pasteboard });
    return { scene, run };
  };

  it('closing the pasteboard brings a connector in the run onto the page its marks land on, and undoes', () => {
    const { scene, run } = paged(true);
    addOnPages(scene, [rect('m1', 200), rect('m2', 300), link('c', ['m1', 'm2']), link('tag', ['c'])]);
    expect(scene.get('c' as NodeId)!.parent).toBe(run);
    expect(scene.get('tag' as NodeId)!.parent).toBe(run);
    scene.setPageRun(run, { pasteboard: false });
    expect(scene.get('m1' as NodeId)!.parent).toBe('a');
    expect(scene.get('c' as NodeId)!.parent).toBe('a');
    expect(scene.get('tag' as NodeId)!.parent).toBe('a');
    scene.undo();
    expect(scene.get('c' as NodeId)!.parent).toBe(run);
    expect(scene.get('m1' as NodeId)!.parent).toBeNull();
  });

  it('takes a connector nested in a placed group into the run when its marks span pages, keeping its world place', () => {
    const scene = createScene<{ n: string }, 'l', Pose>({ systemLayers: [{ id: 'l' }] });
    const run = createPageRun(scene, TWO.pages, TWO.layout);
    addOnPages(scene, [
      { ...rect('g', 5), kind: 'group', pose: { x: 5, y: 5, width: 20, height: 20 } },
      { ...rect('inG', 1), parent: 'g' as NodeId, pose: { x: 1, y: 1, width: 2, height: 2 } },
      rect('onB', 115),
      { ...link('c', ['inG', 'onB'], 'g'), pose: { x: 3, y: 4, width: 0, height: 0 } },
    ]);
    expect(scene.get('g' as NodeId)!.parent).toBe('a');
    expect(scene.get('c' as NodeId)!.parent).toBe(run);
    // World (8, 9): the group's corner (5, 5) plus its own (3, 4).
    const at = composeWorldPose(scenePoseAdapter(scene as never), 'c' as NodeId, scene.composition.compose as never) as Pose;
    expect([at.x, at.y]).toEqual([8, 9]);
  });

  it('brings a follower sent to the run while it had no pages onto the page added after', () => {
    const { scene, run } = paged();
    setPages(scene, { pages: [] });
    addOnPages(scene, [rect('m1', 5), rect('m2', 50)]);
    scene.add({ ...link('c', ['m1', 'm2']), parent: run });
    addPage(scene, { id: 'p', width: 100, height: 50 });
    expect(scene.get('m1' as NodeId)!.parent).toBe('p');
    expect(scene.get('c' as NodeId)!.parent).toBe('p');
  });
});

it.each([
  { pose: { x: 85, y: 20, width: 40, height: 4, rotation: Math.PI / 2 }, x: 81 },
  { pose: { x: 105, y: 20, width: 4, height: 20, transform: [1, 0, 2, 1] as const }, x: 105 },
])('places a transformed mark according to its drawn box', ({ pose, x }) => {
  const scene = load([]);
  createPageRun(scene, [TWO.pages[0]!]);
  const [id] = addOnPages(scene, [{ ...rect('mark', 0), pose }]);
  expect(scene.get(id!)!.pose.x).toBeCloseTo(x);
});

it('settles a follower of a descendant carried by another follower', () => {
  const scene = load([rect('source', 10)]);
  const run = createPageRun(scene, TWO.pages, { ...TWO.layout, pasteboard: true });
  const group = scene.add({ ...rect('group', 0), kind: 'group', parent: run, dependsOn: ['source' as NodeId] });
  const child = scene.add({ ...rect('child', 0), parent: group });
  const tag = scene.add({ ...rect('tag', 0), parent: run, dependsOn: [child] });
  scene.setPageRun(run, { ...TWO.layout, pasteboard: false });
  expect(pageIdOf(scene, group)).toBe('a');
  expect(pageIdOf(scene, tag)).toBe('a');
});

it('leaves an imported nested follower on the page its source lands on', () => {
  const scene = load([]);
  createPageRun(scene, TWO.pages, TWO.layout);
  const [, , , group, tag] = addOnPages(scene, [
    rect('left', 10), rect('right', 120), { ...rect('outer', 10), kind: 'group' },
    { ...rect('inner', 0), kind: 'group', parent: 'outer' as NodeId, dependsOn: ['right' as NodeId] },
    { ...rect('tag', 5), parent: 'inner' as NodeId, dependsOn: ['left' as NodeId] },
  ]);
  expect(pageIdOf(scene, group!)).toBe('b');
  expect(pageIdOf(scene, tag!)).toBe('a');
});

it.each([0, 200])('preserves authored inputs while placing derived nodes on a page at x=%s', (origin) => {
  const scene = load([]);
  createPageRun(scene, [TWO.pages[0]!], { origin: { x: origin, y: 0 } });
  const source = 'source' as NodeId;
  const [additive, fromSource, fallback, authored] = addOnPages(scene, [
    {
      ...rect('additive', 5), dependsOn: [source],
      derivePose: (node, [dep]) => ({ ...node.pose, x: node.pose.x + dep!.pose.x }),
    },
    {
      ...rect('fromSource', 5), dependsOn: [source],
      derivePose: (_node, [dep]) => dep!.pose,
    },
    { ...rect('fallback', origin + 35), dependsOn: [source], derivePose: () => null },
    {
      ...rect('authored', origin + 40), dependsOn: [source],
      derivePose: (node, [dep]) => ({ ...dep!.pose, x: node.pose.x }),
    },
    rect(source, origin + 20),
  ]);
  const world = (id: NodeId) => composeWorldPose(
    scenePoseAdapter(scene as never), id, scene.composition.compose as never,
  ) as Pose;
  expect([additive, fromSource, fallback, authored].map((id) => world(id!).x))
    .toEqual([origin + 25, origin + 20, origin + 35, origin + 40]);
  expect([additive, fromSource, fallback, authored].map((id) => scene.get(id!)!.pose.x)).toEqual([5, 5, 35, 40]);
});
