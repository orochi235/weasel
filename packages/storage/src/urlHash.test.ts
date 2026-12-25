import { describe, expect, it } from 'vitest';
import { decodeUrlHash, encodeUrlHash } from './urlHash';

describe('encodeUrlHash / decodeUrlHash', () => {
  it('round-trips a string', () => {
    const original = JSON.stringify({ trials: '[]', saves: '[]' });
    expect(decodeUrlHash(encodeUrlHash(original))).toBe(original);
  });

  it('round-trips the empty string', () => {
    expect(decodeUrlHash(encodeUrlHash(''))).toBe('');
  });

  it('returns null for an invalid hash', () => {
    expect(decodeUrlHash('not-base64!!!')).toBeNull();
  });

  it.each(['home', 'features', 'top', 'intro1'])('returns null for the anchor %j, though it is valid base64', (anchor) => {
    expect(decodeUrlHash(anchor)).toBeNull();
  });

  it('round-trips text outside ASCII', () => {
    expect(decodeUrlHash(encodeUrlHash('é ✓ 𝄞'))).toBe('é ✓ 𝄞');
  });

  it('reads a fragment whose base64 something percent-encoded on the way', () => {
    const original = JSON.stringify({ a: '1' });
    const encoded = encodeUrlHash(original);
    expect(encoded).toMatch(/[=+/]/);
    expect(decodeUrlHash(encodeURIComponent(encoded))).toBe(original);
  });
});
