import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';

afterEach(() => { cleanup(); document.body.replaceChildren(); });

const entries: MenuEntry[] = [{ kind: 'item', key: 'a', label: 'A', keepOpen: true, run: () => {} }];

/** A container inside an open shadow root, which events leaving it retarget to its host. */
function shadowContainer(mode: ShadowRootMode = 'open'): HTMLElement {
  const host = document.createElement('div');
  document.body.append(host);
  const inner = document.createElement('div');
  host.attachShadow({ mode }).append(inner);
  return inner;
}

it.each(['open', 'closed'] as const)('classifies inside and outside presses and wheels in a %s shadow tree', (mode) => {
  const close = vi.fn();
  const container = shadowContainer(mode);
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'pointer' }} close={close} />, { container });
  const row = container.querySelector('[role="menuitem"]')!;
  fireEvent.pointerDown(row, { composed: true });
  fireEvent.wheel(row, { composed: true });
  expect(close).not.toHaveBeenCalled();
  const outside = document.createElement('div');
  container.append(outside);
  fireEvent.pointerDown(outside, { composed: true });
  expect(close).toHaveBeenCalledTimes(1);
  fireEvent.pointerDown(document.body);
  expect(close).toHaveBeenCalledTimes(2);
});

it('focuses a text row\'s field on Enter in a menu drawn in a shadow tree', () => {
  const container = shadowContainer();
  const text: MenuEntry[] = [{ kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set: () => {} }];
  render(<OpenPanels open={{ seq: 1, entries: text, client: { x: 0, y: 0 }, source: 'keyboard' }} close={() => {}} />, { container });
  const root = container.getRootNode() as ShadowRoot;
  act(() => { fireEvent.keyDown(root.querySelector('[role="menu"]')!, { key: 'Enter' }); });
  expect(root.activeElement).toBe(root.querySelector('input'));
});

it('closes a submenu when its opener scrolls out of its shadow-root panel', () => {
  const container = shadowContainer();
  const choices: MenuEntry[] = [{ kind: 'submenu', key: 'more', label: 'More', entries }];
  render(<OpenPanels open={{ seq: 1, entries: choices, client: { x: 0, y: 0 }, source: 'keyboard' }} close={() => {}} />, { container });
  const parent = container.querySelector('[role="menu"]')!;
  const opener = container.querySelector('[role="menuitem"]')!;
  let y = 40;
  parent.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 100 });
  opener.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y, width: 100, height: 20 });
  fireEvent.keyDown(parent, { key: 'ArrowRight' });
  expect(container.querySelectorAll('[role="menu"]')).toHaveLength(2);
  y = -30;
  fireEvent.scroll(parent);
  expect(container.querySelectorAll('[role="menu"]')).toHaveLength(1);
});
