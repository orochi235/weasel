import { describe, expect, it } from 'vitest';
import { PAGE_A, PAGE_B, pagedScene } from 'core/pages/pagedFixture';
import { createScene } from 'core/scene/scene';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/posing/composeFrame';
import { RIGID_POSE_COMPOSITION } from 'core/scene/posing/composePose';
import { insertSite, siteIn } from './insertSite';

describe('insertSite', () => {
  it('keeps a node inserted into a group on a page partly on that page, with the pasteboard off', () => {
    const { scene } = pagedScene();
    const g = scene.add({ kind: 'group', layer: 'ink', parent: PAGE_A, pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} } as never);
    const site = insertSite(scene as never, { into: g, at: { x: -500, y: 10 } });
    expect(site.parent).toBe(g);
    const placed = site.local({ x: -500, y: 10, width: 20, height: 10 }) as { x: number };
    expect(placed.x + 20).toBeGreaterThan(0);
  });

  it('lands in a pinned container in place of picking one, and refuses when it is gone or refuses the insert', () => {
    const { scene } = pagedScene({ pasteboard: true });
    const a = scene.add({ kind: 'group', layer: 'ink', parent: PAGE_A, pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} } as never);
    const b = scene.add({ kind: 'group', layer: 'ink', parent: PAGE_A, pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} } as never);
    expect(insertSite(scene as never, { into: b, parent: a }).parent).toBe(a);
    expect(insertSite(scene as never, { into: b, parent: null }).parent).toBeNull();
    expect(insertSite(scene as never, { into: b, parent: a, canDropInto: (p) => p !== a }).refused).toBe(true);
    scene.remove(a);
    const gone = insertSite(scene as never, { into: b, parent: a });
    expect(gone.refused).toBe(true);
    expect(insertSite(scene as never, { into: b }).refused).toBeUndefined();
  });

  it('finds the page under a point in the world its plane is seen from', () => {
    const { scene } = pagedScene({ pasteboard: true });
    // Pages a (0..100) and b (110..210) on a plane whose world is the camera's doubled: seen from the camera, b
    // runs 55..105, so a camera point at 60 is over b.
    const planeOf = () => ({ scale: { x: 2, y: 2 }, offset: { x: 0, y: 0 } });
    expect(insertSite(scene as never, { at: { x: 60, y: 10 } }).parent).toBe(PAGE_A);
    expect(insertSite(scene as never, { at: { x: 60, y: 10 }, planeOf }).parent).toBe(PAGE_B);
  });

  it('clamps a page insert in the unlocked destination plane', () => {
    const { scene } = pagedScene();
    scene.setLayerLocked('paper', true);
    const planeOf = (layer: string) => layer === 'ink'
      ? { scale: { x: 1, y: 1 }, offset: { x: 200, y: 0 } } : null;
    const site = insertSite(scene as never, { at: { x: 10, y: 10 }, planeOf });
    expect(site.layer).toBe('ink');
    const inside = { x: 210, y: 10, width: 10, height: 10 };
    expect(site.local(inside)).toEqual(inside);
    expect((site.local({ ...inside, x: 0 }) as { x: number }).x).toBeGreaterThan(190);
  });

  it('leaves it where it is with the pasteboard on', () => {
    const { scene } = pagedScene({ pasteboard: true });
    const g = scene.add({ kind: 'group', layer: 'ink', parent: PAGE_A, pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} } as never);
    const site = insertSite(scene as never, { into: g, at: { x: -500, y: 10 } });
    expect((site.local({ x: -500, y: 10, width: 20, height: 10 }) as { x: number }).x).toBe(-500);
  });

  it('puts a top-level node on the first layer a locked or hidden one does not refuse', () => {
    const scene = createScene<object, 'backdrop' | 'hidden' | 'ink', { x: number; y: number }>({
      systemLayers: [{ id: 'backdrop' }, { id: 'hidden' }, { id: 'ink' }],
      composition: IDENTITY_POSE_COMPOSITION,
    });
    scene.setLayerLocked('backdrop', true);
    scene.setLayerVisible('hidden', false);
    expect(siteIn(scene as never, null).layer).toBe('ink');
  });

  it('puts a node inserted onto a page on a locked layer on the first unlocked, shown layer above it', () => {
    const { scene } = pagedScene();
    scene.setLayerLocked('paper', true);
    const site = siteIn(scene as never, PAGE_A);
    expect(site.parent).toBe(PAGE_A);
    expect(site.layer).toBe('ink');
    expect(() => scene.add({ kind: 'mark', layer: site.layer as 'ink', parent: PAGE_A, pose: { x: 1, y: 1, width: 2, height: 2 }, data: {} })).not.toThrow();
  });

  it('keeps the parent\'s layer when it is unlocked', () => {
    const { scene } = pagedScene();
    expect(siteIn(scene as never, PAGE_A).layer).toBe('paper');
  });

});

describe('siteIn under a container that derives its pose', () => {
  type Box = { x: number; y: number; width: number; height: number };
  const box = (x: number, y = 0, width = 10, height = 10): Box => ({ x, y, width, height });
  const follow = (_n: unknown, deps: readonly ({ pose: Box } | undefined)[]): Box | null => deps[0]?.pose ?? null;
  /** A frame stored at x = 10 that derives x = 30 from `a`; inside it `inner`, stored at 0, deriving x = 70 from `b`. */
  function derived() {
    const scene = createScene<object, 'main', Box>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: box(30), data: {} });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: box(70), data: {} });
    const p = scene.add({ kind: 'group', layer: 'main', pose: box(10), data: {}, dependsOn: [a], derivePose: follow as never });
    const inner = scene.add({ kind: 'group', layer: 'main', parent: p, pose: box(0), data: {}, dependsOn: [b], derivePose: follow as never });
    return { scene, p, inner };
  }

  it('stores an insert against the pose the container draws at, nested and scrolled too', () => {
    const { scene, p, inner } = derived();
    expect((siteIn(scene as never, p).local(box(50)) as Box).x).toBeCloseTo(20);
    expect((siteIn(scene as never, inner).local(box(90)) as Box).x).toBeCloseTo(20);
    scene.scroll.set(p, { x: 5, y: 0 });
    expect((siteIn(scene as never, p).local(box(50)) as Box).x).toBeCloseTo(25);
  });

  it('refuses a pinned insert under a singular displayed frame', () => {
    const { scene, p } = derived();
    scene.overrides.set(p, { pose: { ...box(10), transform: [1, 0, 0, 0] } as Box });
    expect(insertSite(scene as never, { parent: p }).refused).toBe(true);
    expect(insertSite(scene as never, { into: p }).parent).toBeNull();
  });

  it('puts an insert at the top of the tree under a singular frame', () => {
    const scene = createScene<object, 'main', Box>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    const flat = scene.add({ kind: 'group', layer: 'main', pose: { ...box(10), transform: [1, 0, 0, 0] } as never, data: {} });
    expect(siteIn(scene as never, flat).parent).toBeNull();
  });
});
