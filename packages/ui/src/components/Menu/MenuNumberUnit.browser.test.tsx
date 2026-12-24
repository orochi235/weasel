import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import type { CSSProperties } from 'react';
import type { MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from '@weasel-js/ui/testing/contextMenu';

afterEach(cleanup);

it.each(['ltr', 'rtl'] as const)('keeps an attached percent visible in a narrow scrolling %s menu', async (dir) => {
  await page.viewport(170, 120);
  const entries: MenuEntry[] = [
    { kind: 'number', key: 'percent', label: 'Opacity', value: 50, suffix: '%', set: () => {} },
    { kind: 'number', key: 'plain', label: 'Plain', value: 50, set: () => {} },
    ...Array.from({ length: 10 }, (_, i): MenuEntry => ({
      kind: 'item', key: String(i), label: String(i), run: () => {},
    })),
  ];
  render(
    <div style={{ '--wzl-font-size': '18px' } as CSSProperties}>
      <OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'pointer', dir }} close={() => {}} />
    </div>,
  );
  const panel = screen.getByRole('menu');
  const bounds = panel.getBoundingClientRect();
  const left = bounds.left + panel.clientLeft;
  const unit = screen.getByText('%').getBoundingClientRect();
  expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight);
  expect(unit.left).toBeGreaterThanOrEqual(left);
  expect(unit.right).toBeLessThanOrEqual(left + panel.clientWidth);
  const opacity = screen.getByRole('spinbutton', { name: 'Opacity' }).getBoundingClientRect();
  const plain = screen.getByRole('spinbutton', { name: 'Plain' }).getBoundingClientRect();
  expect(dir === 'rtl' ? opacity.left : opacity.right).toBeCloseTo(dir === 'rtl' ? plain.left : plain.right);
});
