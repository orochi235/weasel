import { describe, expect, it } from 'vitest';
import { parsePoints } from './shapes';

describe('parsePoints', () => {
  it('keeps the pairs before a malformed part, and warns', () => {
    const warnings: string[] = [];
    expect(parsePoints('0,0 10,0 bad 10,10 0,10', (m) => warnings.push(m))).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }]);
    expect(warnings).toEqual(['points="0,0 10,0 bad 10,10 0,10" is malformed after 4 numbers; the rest is not drawn']);
  });

  it('reads numbers that need no separator between them', () => {
    const warnings: string[] = [];
    expect(parsePoints(' 0,0 10-5 1.5.5 ', (m) => warnings.push(m))).toEqual([{ x: 0, y: 0 }, { x: 10, y: -5 }, { x: 1.5, y: 0.5 }]);
    expect(warnings).toEqual([]);
  });
});
