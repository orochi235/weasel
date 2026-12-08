import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('clips the root, so nothing positioned past the viewport scrolls the page', () => {
  const css = readFileSync(join(__dirname, 'app.css'), 'utf8');
  const root = /html,\s*body,\s*#root\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
  expect(root).toMatch(/overflow:\s*hidden/);
});
