import { afterEach, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';

afterEach(cleanup);

it('takes a letter typed with AltGr, which reports Ctrl and Alt, as typeahead', () => {
  const entries: MenuEntry[] = ['Alpha', 'Łódź'].map((label) => ({ kind: 'item', key: label, label, run: () => {} }));
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'keyboard' }} close={() => {}} />);
  const menu = screen.getByRole('menu');
  act(() => { fireEvent.keyDown(menu, { key: 'ł', ctrlKey: true, altKey: true, modifierAltGraph: true }); });
  expect(menu.getAttribute('aria-activedescendant')).toBe(screen.getByRole('menuitem', { name: 'Łódź' }).id);
});
