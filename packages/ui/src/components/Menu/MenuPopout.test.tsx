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

it.each([false, true])('places an anchored menu across an offset iframe boundary (reverse: %s)', (reverse) => {
  const { container, doc, view } = popoutContainer();
  const frame = view.frameElement!;
  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 50, 300, 200));
  Object.defineProperties(frame, { clientLeft: { value: 2 }, clientTop: { value: 3 } });
  const triggerDoc = reverse ? doc : document;
  const trigger = triggerDoc.createElement('button');
  triggerDoc.body.append(trigger);
  vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 130, 20, 10));

  const target = reverse ? document.body : container;
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 0, y: 0 }, source: 'pointer', trigger }} close={() => {}} />, { container: target });
  const panel = target.querySelector<HTMLElement>('[role="menu"]')!;
  expect(panel.style.left).toBe(reverse ? '142px' : '58px');
  expect(panel.style.top).toBe(reverse ? '193px' : '87px');
});

it('places a menu raised at a point in a padded iframe, and drawn by a host in the parent, at that point', () => {
  const { doc, view } = popoutContainer();
  const frame = view.frameElement as HTMLIFrameElement;
  frame.style.padding = '20px';
  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(40, 50, 300, 200));
  Object.defineProperties(frame, { clientLeft: { value: 2 }, clientTop: { value: 3 } });
  const from = doc.createElement('div');
  doc.body.append(from);
  const close = vi.fn();
  render(<OpenPanels open={{ seq: 1, entries, client: { x: 10, y: 10 }, source: 'pointer', from }} close={close} />);
  const panel = document.querySelector<HTMLElement>('[role="menu"]')!;
  expect(panel.style.left).toBe('72px');
  expect(panel.style.top).toBe('83px');
  // A press in the frame the menu was raised in is outside it, and closes it.
  fireEvent.pointerDown(doc.body);
  expect(close).toHaveBeenCalled();
});
