import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import type { MenuEntry } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';

afterEach(() => { cleanup(); document.body.replaceChildren(); });

const entries: MenuEntry[] = [
  { kind: 'text', key: 'name', label: 'Name', value: 'Layer 1', set: () => {} },
  { kind: 'item', key: 'a', label: 'A', keepOpen: true, run: () => {} },
];

/** A container in a same-origin popout's document, which has its own window. */
function popoutContainer(): { container: HTMLElement; doc: Document; view: Window } {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const doc = frame.contentDocument!;
  const container = doc.createElement('div');
  doc.body.append(container);
  return { container, doc, view: frame.contentWindow! };
}

it('focuses a text row\'s field on Enter in a menu drawn in a popout', () => {
  const { container, doc } = popoutContainer();
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'keyboard' }} close={() => {}} />, { container });
  act(() => { fireEvent.keyDown(container.querySelector('[role="menu"]')!, { key: 'Enter' }); });
  expect(doc.activeElement).toBe(container.querySelector('input'));
});

it('dismisses a menu drawn in a popout on a press outside it in the popout, and not on one on its rows', () => {
  const { container, doc, view } = popoutContainer();
  const close = vi.fn();
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'pointer' }} close={close} />, { container });
  fireEvent.pointerDown(container.querySelector('[role="menuitem"]')!);
  expect(close).not.toHaveBeenCalled();
  fireEvent.pointerDown(doc.body);
  expect(close).toHaveBeenCalled();
  close.mockClear();
  fireEvent(view, new (view as unknown as typeof globalThis).Event('resize'));
  expect(close).toHaveBeenCalled();
});
