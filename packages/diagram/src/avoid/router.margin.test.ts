import { describe, expect, it } from 'vitest';
import { edgeBetween, entersBox, rectShape } from './avoidFixture';
import { createAvoidRouter } from './router';
import type { AvoidInput, AvoidObstacle } from './types';

const from = rectShape('from', -5, -5, 5, 10);
const to = rectShape('to', 100, -5, 5, 10);
/** Taller than everything else, and its clearance taller again: a window that holds every raw box shows no way round. */
const blocker: AvoidObstacle = rectShape('blocker', 40, -18, 20, 36);
const input: AvoidInput = { obstacles: [from, to, blocker], edges: [edgeBetween('e', from, to, 'e', 'w')] };

function expectRoundBlocker(route: readonly { x: number; y: number }[] | null | undefined): void {
  expect(route?.length).toBeGreaterThan(0);
  const full = [{ x: 0, y: 0 }, ...route!, { x: 100, y: 0 }];
  full.slice(1).forEach((p, i) => expect(entersBox(full[i]!, p, blocker.box)).toBe(false));
}

describe('a router with no search margin', () => {
  it('goes round the clearance of the tallest obstacle in a commit', () => {
    expectRoundBlocker(createAvoidRouter({ margin: 0 }).update(input).get('e'));
  });

  it('goes round it in a drag frame that moves it there', () => {
    const router = createAvoidRouter({ margin: 0 });
    const edges = [{ ...edgeBetween('e', from, to, 'e', 'w'), route: [] }];
    router.seed({ obstacles: [from, to], edges });
    const frame = { obstacles: [from, to, blocker], edges };
    expectRoundBlocker(router.update(frame, { preview: true }).get('e'));
  });
});
