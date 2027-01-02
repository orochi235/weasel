import { describe, expect, it } from 'vitest';
import { followerHome, followerLandings, keepOnPage, rehomedFollowers, pageForBounds, pageForPoint } from './pagePlacement';
import { ON_PAGE, PAGE_A, PAGE_B, pagedScene } from './pagedFixture';

describe('pageForPoint', () => {
  it('is the page under the point', () => {
    const { scene } = pagedScene();
    expect(pageForPoint(scene, { x: 150, y: 20 })).toBe(PAGE_B);
  });

  it('is the nearer page for a point in the gap, with the pasteboard off', () => {
    const { scene } = pagedScene();
    expect(pageForPoint(scene, { x: 102, y: 20 })).toBe(PAGE_A);
    expect(pageForPoint(scene, { x: 108, y: 20 })).toBe(PAGE_B);
  });

  it('is null for a point in the gap, with the pasteboard on', () => {
    const { scene } = pagedScene({ pasteboard: true });
    expect(pageForPoint(scene, { x: 102, y: 20 })).toBeNull();
  });
});

describe('keepOnPage', () => {
  it('keeps a box with less than one unit of overlap in place', () => {
    expect(keepOnPage({ x: 0, y: 0, width: 100, height: 100 }, { x: -10, y: 2, width: 10.5, height: 2 })).toEqual({ dx: 0, dy: 0 });
  });

  const page = { x: 0, y: 0, width: 100, height: 50 };

  it('does not shift a box already on the page', () => {
    expect(keepOnPage(page, { x: 10, y: 10, width: 20, height: 10 })).toEqual({ dx: 0, dy: 0 });
  });

  it('brings a box wholly right of the page back by enough to leave 1 unit on it', () => {
    expect(keepOnPage(page, { x: 150, y: 10, width: 20, height: 10 })).toEqual({ dx: -51, dy: 0 });
  });

  it('brings a box above and left of the page back on both axes', () => {
    expect(keepOnPage(page, { x: -40, y: -30, width: 20, height: 10 })).toEqual({ dx: 21, dy: 21 });
  });
});

describe('pageForBounds', () => {
  const gap = { x: 102, y: 10, width: 2, height: 2 };

  it('is the nearer page for a box in the gap, with the pasteboard off', () => {
    expect(pageForBounds(pagedScene().scene, gap)?.id).toBe(PAGE_A);
  });

  it('is null for a box in the gap, with the pasteboard on', () => {
    expect(pageForBounds(pagedScene({ pasteboard: true }).scene, gap)).toBeNull();
  });
});

describe('followerHome', () => {
  it('is the page every node it follows is on, else the run, and null for a node following none', () => {
    const { scene, run } = pagedScene();
    const onB = scene.add({ kind: 'mark', layer: 'ink', parent: PAGE_B, pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} });
    expect(followerHome(scene, { dependsOn: [ON_PAGE] })).toBe(PAGE_A);
    expect(followerHome(scene, { dependsOn: [ON_PAGE, onB] })).toBe(run);
    expect(followerHome(scene, { dependsOn: [ON_PAGE] }, () => PAGE_B)).toBe(PAGE_B);
    expect(followerHome(scene, {})).toBeNull();
  });
});

describe('followerLandings', () => {
  it('resolves a follower of a follower by where that one lands, in any order, and a cycle to the run', () => {
    const { scene } = pagedScene();
    const landed = new Map([[ON_PAGE as string, PAGE_B as string]]);
    const link = { id: 'link', dependsOn: [ON_PAGE as string] };
    const tag = { id: 'tag', dependsOn: ['link'] };
    expect([...followerLandings(scene, landed, [tag, link])].sort()).toEqual([['link', PAGE_B], ['tag', PAGE_B]]);
    expect(followerLandings(scene, new Map(), [tag, link]).get('tag')).toBe(PAGE_A);
    const loop = followerLandings(scene, new Map(), [{ id: 'x', dependsOn: ['y'] }, { id: 'y', dependsOn: ['x'] }]);
    expect([loop.get('x'), loop.get('y')]).toEqual([null, null]);
  });
});

it('plans a nested follower move when its dependency is itself rehomed', () => {
  const { scene } = pagedScene();
  const pose = { x: 0, y: 0, width: 10, height: 10 };
  const group = scene.add({ kind: 'group', layer: 'ink', parent: PAGE_A, pose, data: {} });
  const connector = scene.add({ kind: 'mark', layer: 'ink', parent: PAGE_A, pose, data: {}, dependsOn: [ON_PAGE] });
  const label = scene.add({ kind: 'mark', layer: 'ink', parent: group, pose, data: {}, dependsOn: [connector] });
  const homes = rehomedFollowers(scene, new Map([[group, PAGE_A], [ON_PAGE, PAGE_B]]));
  expect(homes.get(connector)).toBe(PAGE_B);
  expect(homes.get(label)).toBe(PAGE_B);
});
