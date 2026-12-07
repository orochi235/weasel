import { describe, expect, it } from 'vitest';
import { spatialize } from './spatialize';

describe('spatialize, shrunk from the property tests', () => {
  it('cliffs to silence past a reference distance of 0 even with no rolloff', () => {
    expect(spatialize({ x: 0, y: 1 }, { x: 0, y: 0 }, { refDistance: 0, rolloffFactor: 0 }).gain).toBe(0);
  });
});
