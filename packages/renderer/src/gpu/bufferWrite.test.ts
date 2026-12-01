import { describe, expect, it } from 'vitest';
import { bytesOf } from './bufferWrite';

describe('bytesOf', () => {
  it('refuses a source range past the end of a view over a larger buffer', () => {
    const view = new Float32Array(32).subarray(0, 10);
    expect(() => bytesOf(view, 5, 10)).toThrow(RangeError);
    expect(() => bytesOf(view, -1, 2)).toThrow(RangeError);
    expect(() => bytesOf(view, 11)).toThrow(RangeError);
    expect(bytesOf(view, 5, 5).byteLength).toBe(20);
    expect(bytesOf(view, 4).byteLength).toBe(24);
  });
});
