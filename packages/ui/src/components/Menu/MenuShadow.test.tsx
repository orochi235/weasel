import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';

afterEach(() => { cleanup(); document.body.replaceChildren(); });

const entries: MenuEntry[] = [{ kind: 'item', key: 'a', label: 'A', keepOpen: true, run: () => {} }];

/** A container inside an open shadow root, which events leaving it retarget to its host. */
function shadowContainer(): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  const inner = document.createElement('div');
  host.attachShadow({ mode: 'open' }).append(inner);
  return inner;
}

it('stays open on a press or wheel inside a menu drawn in a shadow tree, and closes on one outside it', () => {
  const close = vi.fn();
  const container = shadowContainer();
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'pointer' }} close={close} />, { container });
  const row = container.querySelector('[role="menuitem"]')!;
  fireEvent.pointerDown(row, { composed: true });
  fireEvent.wheel(row, { composed: true });
  expect(close).not.toHaveBeenCalled();
  fireEvent.pointerDown(document.body);
  expect(close).toHaveBeenCalled();
});

it('focuses a text row\'s field on Enter in a menu drawn in a shadow tree', () => {
  const container = shadowContainer();
  const text: MenuEntry[] = [{ kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set: () => {} }];
  render(<OpenPanels open={{ seq: 1, entries: text, client: { x: 0, y: 0 }, source: 'keyboard' }} close={() => {}} />, { container });
  const root = container.getRootNode() as ShadowRoot;
  act(() => { fireEvent.keyDown(root.querySelector('[role="menu"]')!, { key: 'Enter' }); });
  expect(root.activeElement).toBe(root.querySelector('input'));
});
