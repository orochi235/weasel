import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { WeaselProvider } from '@weasel-js/core';
import { dynamicActionId, type ActionsRegistry } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { CommandDialogs, PALETTE_ID } from './CommandDialogs';

afterEach(cleanup);
// jsdom has no layout, so no scrollIntoView; the palette calls it on every highlight.
beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
});

function dialogs() {
  let registry: ActionsRegistry | null = null;
  function Read() {
    registry = useActionsRegistry();
    return null;
  }
  render(<WeaselProvider><CommandDialogs /><Read /></WeaselProvider>);
  const open = () => act(() => { registry!.trigger(dynamicActionId(PALETTE_ID)); });
  const opener = () => screen.getAllByRole('option').find((o) => o.textContent?.startsWith('Commands'))!;
  return { open, opener };
}

it('lists its own opener as disabled while the palette is open, and opens again once closed', () => {
  const { open, opener } = dialogs();
  open();
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(opener().getAttribute('aria-disabled')).toBe('true');
  expect(opener().textContent).toContain('The command palette is already open');
  fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
  expect(screen.queryByRole('dialog')).toBeNull();
  open();
  expect(screen.getByRole('dialog')).toBeTruthy();
  expect(opener().getAttribute('aria-disabled')).toBe('true');
});
