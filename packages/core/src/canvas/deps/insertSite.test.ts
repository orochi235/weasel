import { describe, expect, it } from 'vitest';
import { PAGE_A, pagedScene } from 'core/pages/pagedFixture';
import { createScene } from 'core/scene/scene';
import { IDENTITY_POSE_COMPOSITION } from 'core/scene/composeFrame';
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
