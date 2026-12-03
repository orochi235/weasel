import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';

afterEach(cleanup);

const color = (key: string, label: string): MenuEntry => ({ kind: 'color', key, label, value: '#336699', set: () => {} });
const row = (name: string) => screen.getByRole('menuitem', { name: new RegExp(`^${name}`) });

it('keeps a color row\'s picker on its row when a row is inserted above it', () => {
  const close = () => {};
  const before = [color('fill', 'Fill'), color('stroke', 'Stroke')];
  const { rerender } = render(<OpenPanels open={{ seq: 1, entries: before, client: { x: 0, y: 0 }, source: 'pointer' }} close={close} />);
  fireEvent.click(row('Stroke'));
  expect(row('Stroke').getAttribute('aria-expanded')).toBe('true');
  const after = [color('fill', 'Fill'), color('shadow', 'Shadow'), color('stroke', 'Stroke')];
  rerender(<OpenPanels open={{ seq: 1, entries: after, client: { x: 0, y: 0 }, source: 'pointer' }} close={close} />);
  expect(row('Shadow').getAttribute('aria-expanded')).toBe('false');
  expect(row('Stroke').getAttribute('aria-expanded')).toBe('true');
});
