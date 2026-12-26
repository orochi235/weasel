/** jsdom does not move focus events across a shadow root as a browser does. */
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { useCanvasFocus } from '@weasel-js/react';

afterEach(cleanup);

test('focus inside the host\'s shadow root is not focus on the host', () => {
  let focus!: ReturnType<typeof useCanvasFocus>;
  function Owner() {
    focus = useCanvasFocus();
    return <><div data-host {...focus.focusProps} /><button type="button">outside</button></>;
  }
  const { container } = render(<Owner />);
  const host = container.querySelector<HTMLElement>('[data-host]')!;
  const outside = container.querySelector('button')!;
  const inner = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('input'));
  const focusing = (el: HTMLElement) => {
    act(() => el.focus());
    expect(focus.focused).toBe(focus.getFocused());
    return focus.focused;
  };
  expect(focusing(inner)).toBe(false);
  expect(focusing(host)).toBe(true);
  expect(focusing(inner)).toBe(false);
  expect(focusing(outside)).toBe(false);
  expect(focusing(host)).toBe(true);
  expect(focusing(outside)).toBe(false);
  expect(focusing(inner)).toBe(false);
});

function mountHost() {
  const held = {} as { focus: ReturnType<typeof useCanvasFocus> };
  function Owner() {
    held.focus = useCanvasFocus();
    return <div data-host {...held.focus.focusProps} />;
  }
  const { container } = render(<Owner />);
  const host = container.querySelector<HTMLElement>('[data-host]')!;
  act(() => host.focus());
  expect(held.focus.focused).toBe(true);
  return { host, held };
}

test('focus in a shadow root attached to the focused host is not focus on the host', async () => {
  const { host, held } = mountHost();
  const inner = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('input'));
  act(() => inner.focus());
  expect(held.focus.getFocused()).toBe(false);
  await expect.poll(() => held.focus.focused, { timeout: 5000 }).toBe(false);
});

test('a focused host that is hidden stops being focused', async () => {
  const { host, held } = mountHost();
  host.hidden = true;
  await expect.poll(() => held.focus.focused, { timeout: 5000 }).toBe(false);
  expect(held.focus.getFocused()).toBe(false);
});
