import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { devOrigin, LABS } from './labs';

describe('LABS', () => {
  // Each lab's vite base ends in a slash, and vite answers 404 for the base without it.
  it('links every lab at a path ending in a slash', () => {
    for (const lab of LABS) expect(new URL(lab.href, 'http://site').pathname, lab.label).toMatch(/\/$/);
  });
});

describe('LABS in a build', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('links only labs that the Pages workflow deploys', async () => {
    vi.stubEnv('DEV', false);
    vi.resetModules();
    const { LABS: built } = await import('./labs');
    const workflow = readFileSync(join(import.meta.dirname, '../../.github/workflows/pages.yml'), 'utf8');
    expect(built).not.toEqual([]);
    for (const lab of built) {
      const dir = new URL(lab.href, 'http://site').pathname.replace(/^\/weasel\/(.*)\/$/, '$1');
      expect(workflow, lab.label).toContain(` dist-demo/${dir}/\n`);
    }
  });
});

describe('devOrigin', () => {
  it("names the host serving the page, so a LAN visitor's links reach the same machine", () => {
    expect(devOrigin(5180, { protocol: 'http:', hostname: '192.168.1.20' })).toBe('http://192.168.1.20:5180');
  });
});
