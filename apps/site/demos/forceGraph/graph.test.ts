import { describe, expect, it } from 'vitest';
import { makeGraph } from './graph';

const size = { radius: 4, charge: -30, linkDistance: 24 };
const bounds = { width: 100, height: 100 };

describe('makeGraph', () => {
  it('refuses more links than the nodes have distinct pairs', () => {
    expect(() => makeGraph({ ...size, count: 4, links: 7 }, bounds)).toThrow(RangeError);
    expect(() => makeGraph({ ...size, count: 1, links: 1 }, bounds)).toThrow(RangeError);
  });

  it('finishes with every pair taken under a random that repeats itself', () => {
    const { links } = makeGraph({ ...size, count: 4, links: 6 }, bounds, () => 0);
    const keys = new Set(links.map((l) => [l.source, l.target].sort().join('-')));
    expect(links).toHaveLength(6);
    expect(keys.size).toBe(6);
  });
});
