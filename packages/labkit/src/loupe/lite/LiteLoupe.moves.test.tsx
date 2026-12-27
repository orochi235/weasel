import { act, fireEvent, render, screen } from '@testing-library/react';
import { giveKeys } from '@weasel-js/react/testing/giveKeys';
import { useRef } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { LensSource, LensSourceRequest } from '../sources/lensSource';
import { LiteLoupe, type LiteLoupeProps } from './LiteLoupe';

afterEach(() => vi.restoreAllMocks());

/** A source recording every request it is sent. */
function recordingSource() {
  const requests: LensSourceRequest<unknown>[] = [];
  const source: LensSource<unknown> = {
    kind: 'live',
    produces: 'dom',
    label: () => 'Recorded',
    status: () => true,
    subscribe: () => () => {},
    attach(_slot, request) {
      requests.push(request);
      return { update: (next) => requests.push(next), detach: () => {} };
    },
  };
  return { source, requests };
}

function Host(props: Omit<LiteLoupeProps, 'hostRef'>) {
  const ref = useRef<HTMLDivElement | null>(null);
  return (
    <div ref={ref} data-testid="host">
      <LiteLoupe hostRef={ref} enabled {...props} />
    </div>
  );
}

const host = () => screen.getByTestId('host');

it('keeps the lens on a still pointer as a scroll moves its host, showing what is under it now', () => {
  const { source, requests } = recordingSource();
  const onLens = vi.fn();
  render(<Host source={source} onLens={onLens} />);
  fireEvent.pointerMove(host(), { clientX: 40, clientY: 25 });
  expect(requests.at(-1)?.reticle).toEqual({ x: 40, y: 25 });
  vi.spyOn(host(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -30, 0, 0));
  act(() => {
    window.dispatchEvent(new Event('scroll'));
  });
  expect(requests.at(-1)?.reticle).toEqual({ x: 40, y: 25 });
  const bubble = document.querySelector<HTMLElement>('.lk-loupe') as HTMLElement;
  // Its 200 px box still centered on the pointer, which is now 55 px down the host.
  expect(bubble.style.getPropertyValue('--lk-loupe-y')).toBe('-75px');
  expect(onLens).toHaveBeenLastCalledWith(expect.objectContaining({ center: { x: 40, y: 55 } }));
});

it('puts the lens away when a scroll moves its host out from under a still pointer', () => {
  const { source } = recordingSource();
  render(<Host source={source} />);
  let under: Element = host();
  document.elementFromPoint = () => under;
  try {
    fireEvent.pointerMove(host(), { clientX: 40, clientY: 25 });
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(document.querySelector('.lk-loupe')).not.toBeNull();
    under = document.body;
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });
    expect(document.querySelector('.lk-loupe')).toBeNull();
  } finally {
    Reflect.deleteProperty(document, 'elementFromPoint');
  }
});

it('samples a still aim again as its host moves, with no source attached', () => {
  let color = '#ff0000';
  const onColorChange = vi.fn();
  const source = { ...recordingSource().source, sample: () => color };
  render(<Host source={source} hollow onColorChange={onColorChange} />);
  fireEvent.pointerMove(host(), { clientX: 40, clientY: 25 });
  color = '#0000ff';
  act(() => {
    window.dispatchEvent(new Event('scroll'));
  });
  expect(onColorChange).toHaveBeenLastCalledWith('#0000ff');
});

it('places the bubble inside a bordered, scrolled lab body, where absolute positioning starts', () => {
  const { source } = recordingSource();
  render(
    <div className="lk-lab__body" data-testid="body">
      <Host source={source} />
    </div>,
  );
  const body = screen.getByTestId('body');
  Object.defineProperty(body, 'clientLeft', { value: 8 });
  Object.defineProperty(body, 'clientTop', { value: 8 });
  Object.defineProperty(body, 'scrollTop', { value: 50 });
  fireEvent.pointerMove(host(), { clientX: 140, clientY: 125 });
  const bubble = document.querySelector<HTMLElement>('.lk-loupe') as HTMLElement;
  expect(bubble.parentElement).toBe(body);
  // Its 200 px box centered on (140 - 8, 125 - 8 + 50).
  expect(Number.parseFloat(bubble.style.getPropertyValue('--lk-loupe-x'))).toBe(32);
  expect(Number.parseFloat(bubble.style.getPropertyValue('--lk-loupe-y'))).toBe(67);
});

it('draws the bubble, and asks its source for a box, at the size a scaled host shows the lens', () => {
  const { source, requests } = recordingSource();
  render(<Host source={source} />);
  Object.defineProperty(host(), 'offsetWidth', { value: 400 });
  Object.defineProperty(host(), 'offsetHeight', { value: 400 });
  vi.spyOn(host(), 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 200));
  fireEvent.pointerMove(host(), { clientX: 40, clientY: 25 });
  const bubble = document.querySelector<HTMLElement>('.lk-loupe') as HTMLElement;
  expect(bubble.style.getPropertyValue('--lk-loupe-width')).toBe('100px');
  expect(bubble.style.getPropertyValue('--lk-loupe-height')).toBe('100px');
  expect(requests.at(-1)?.size).toEqual({ width: 100, height: 100 });
});

it('tells its source how much the page scales the element the bubble is drawn in', () => {
  const { source, requests } = recordingSource();
  render(
    <div className="lk-lab__body" data-testid="body">
      <Host source={source} />
    </div>,
  );
  const body = screen.getByTestId('body');
  Object.defineProperty(body, 'offsetWidth', { value: 400 });
  Object.defineProperty(body, 'offsetHeight', { value: 400 });
  vi.spyOn(body, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 100));
  fireEvent.pointerMove(host(), { clientX: 40, clientY: 25 });
  expect(requests.at(-1)?.slotScale).toEqual({ x: 0.5, y: 0.25 });
  // 200 host px, which the page shows unscaled, in the body's own px.
  expect(requests.at(-1)?.size).toEqual({ width: 400, height: 800 });
});

it('moves a still lens’s report to a new onLens, telling the one it replaced null', () => {
  function Reporting({ onLens }: { onLens: (l: unknown) => void }) {
    const ref = useRef<HTMLDivElement | null>(null);
    return (
      <div ref={ref} data-testid="host">
        <LiteLoupe hostRef={ref} hollow enabled onLens={onLens} />
      </div>
    );
  }
  const first = vi.fn();
  const second = vi.fn();
  const { rerender } = render(<Reporting onLens={first} />);
  fireEvent.pointerMove(host(), { clientX: 40, clientY: 25 });
  expect(first).toHaveBeenLastCalledWith(expect.objectContaining({ center: { x: 40, y: 25 } }));
  rerender(<Reporting onLens={second} />);
  expect(first).toHaveBeenLastCalledWith(null);
  expect(second).toHaveBeenLastCalledWith(expect.objectContaining({ center: { x: 40, y: 25 } }));
});

it('follows a host moved by a scroll inside the shadow root it is drawn in', () => {
  const { source } = recordingSource();
  const onLens = vi.fn();
  const outer = document.body.appendChild(document.createElement('div'));
  const root = outer.attachShadow({ mode: 'open' });
  const scroller = root.appendChild(document.createElement('div'));
  const { unmount } = render(<Host source={source} onLens={onLens} />, { container: scroller });
  const inner = scroller.querySelector('[data-testid="host"]') as HTMLElement;
  fireEvent.pointerMove(inner, { clientX: 40, clientY: 25 });
  vi.spyOn(inner, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -30, 0, 0));
  act(() => {
    scroller.dispatchEvent(new Event('scroll'));
  });
  expect(onLens).toHaveBeenLastCalledWith(expect.objectContaining({ center: { x: 40, y: 55 } }));
  unmount();
  outer.remove();
});

it('opens no lens for a still pointer whose host has gone from under it, on or peeked', () => {
  const { source } = recordingSource();
  let under: Element | null = null;
  document.elementFromPoint = () => under;
  try {
    const { rerender } = render(<Host source={source} enabled={false} />);
    under = host();
    fireEvent.pointerMove(host(), { clientX: 40, clientY: 25 });
    under = document.body;
    rerender(<Host source={source} enabled />);
    expect(document.querySelector('.lk-loupe')).toBeNull();

    rerender(<Host source={source} enabled={false} />);
    under = host();
    fireEvent.pointerMove(host(), { clientX: 40, clientY: 25 });
    under = document.body;
    giveKeys(host());
    fireEvent.keyDown(window, { key: 'Alt' });
    expect(document.querySelector('.lk-loupe')).toBeNull();
    under = host();
    fireEvent.pointerMove(host(), { clientX: 41, clientY: 25 });
    expect(document.querySelector('.lk-loupe')).not.toBeNull();
    fireEvent.keyUp(window, { key: 'Alt' });
  } finally {
    Reflect.deleteProperty(document, 'elementFromPoint');
  }
});
