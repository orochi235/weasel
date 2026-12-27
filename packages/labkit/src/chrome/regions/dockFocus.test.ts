import { afterEach, expect, it, vi } from 'vitest';
import { createDockFocusHandoff } from './dockFocus';

afterEach(() => {
  vi.useRealTimers();
  document.body.replaceChildren();
});

const button = (into: Node) => into.appendChild(document.createElement('button'));

it.each([
  ['the page', () => document.body as Node],
  [
    'a shadow root',
    () => document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' }),
  ],
])(
  'focuses the control that replaces a pressed one in %s, and pulls no focus held elsewhere',
  (_, make) => {
    vi.useFakeTimers();
    const root = make();
    const handoff = createDockFocusHandoff(() => null);
    const pressed = button(root);
    pressed.focus();
    handoff.moved('s', 'dock');
    pressed.remove();
    const next = button(root);
    handoff.claim('s', 'dock', next);
    expect((next.getRootNode() as Document | ShadowRoot).activeElement).toBe(next);

    const outside = button(document.body);
    outside.focus();
    handoff.moved('s', 'undock');
    handoff.claim('s', 'undock', button(root));
    expect(document.activeElement).toBe(outside);
    handoff.dispose();
  },
);
