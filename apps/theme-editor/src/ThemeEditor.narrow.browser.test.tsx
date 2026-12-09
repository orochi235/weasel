import '@weasel-js/theme/tokens.css';
import '@weasel-js/labkit/styles.css';
import './app.css';
import { cleanup, render, screen } from '@testing-library/react';
import { IconRegistryProvider } from '@weasel-js/icons/react';
import type { StoredTheme } from '@weasel-js/theme/engine';
import { kitIcons } from '@weasel-js/ui-canvas/kit-icons';
import { afterEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { ThemeEditor } from './ThemeEditor';
import { weasel } from './theme/fixtures';

afterEach(cleanup);

test('at a narrow viewport, the workbench scrolls in its own box and the page never does', async () => {
  await page.viewport(800, 600);
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(root);
  const stored: StoredTheme = { name: 'weasel', hash: 'h1', emits: true, definition: weasel };
  render(
    <IconRegistryProvider icons={kitIcons}>
      <ThemeEditor api={{ list: async () => [stored], get: vi.fn(), put: vi.fn() }} />
    </IconRegistryProvider>,
    { container: root },
  );
  await screen.findByRole('region', { name: 'Ramps layer' }, { timeout: 10_000 });
  window.scrollTo(0, 5000);
  expect(window.scrollY).toBe(0);
  root.remove();
});
