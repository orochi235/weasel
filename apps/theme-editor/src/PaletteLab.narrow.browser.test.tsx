import '@weasel-js/theme/tokens.css';
import '@weasel-js/labkit/styles.css';
import './app.css';
import { cleanup, render, screen } from '@testing-library/react';
import { IconRegistryProvider } from '@weasel-js/icons/react';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import { afterEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { PaletteLab } from './PaletteLab';
import styles from './PaletteLab.module.css';

// Whether the preview keeps a usable width is layout, so only a real browser can answer it.

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const frame = () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));

async function mount(width: number) {
  await page.viewport(width, 640);
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(root);
  render(
    <IconRegistryProvider icons={kitIcons}>
      <PaletteLab />
    </IconRegistryProvider>,
    { container: root },
  );
  await screen.findByRole('button', { name: /^(Copied|Copy as tokens)$/ }, { timeout: 10_000 });
  await frame();
  const box = (cls: string) => document.querySelector<HTMLElement>(`.${cls}`)!.getBoundingClientRect();
  return { root, controls: box(styles.controls!), preview: box(styles.preview!) };
}

test('at a 320px viewport, the preview goes beneath the controls at a usable width, its copy button reachable', async () => {
  const { root, controls, preview } = await mount(320);
  expect(preview.width).toBeGreaterThan(240);
  expect(preview.top).toBeGreaterThanOrEqual(controls.bottom);
  const copy = screen.getByRole('button', { name: /^(Copied|Copy as tokens)$/ });
  copy.scrollIntoView();
  await frame();
  const at = copy.getBoundingClientRect();
  expect(at.width).toBeGreaterThan(0);
  expect(document.elementFromPoint(at.left + at.width / 2, at.top + at.height / 2)?.closest('button')).toBe(copy);
  root.remove();
});

test('at a wide viewport, the preview stays beside the controls', async () => {
  const { root, controls, preview } = await mount(1200);
  expect(preview.left).toBeGreaterThanOrEqual(controls.right);
  root.remove();
});
