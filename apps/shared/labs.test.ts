import { describe, expect, it } from 'vitest';
import { devOrigin, LABS } from './labs';

describe('LABS', () => {
  // Each lab's vite base ends in a slash, and vite answers 404 for the base without it.
  it('links every lab at a path ending in a slash', () => {
    for (const lab of LABS) expect(new URL(lab.href, 'http://site').pathname, lab.label).toMatch(/\/$/);
  });
});

describe('devOrigin', () => {
  it("names the host serving the page, so a LAN visitor's links reach the same machine", () => {
    expect(devOrigin(5180, { protocol: 'http:', hostname: '192.168.1.20' })).toBe('http://192.168.1.20:5180');
  });
});
