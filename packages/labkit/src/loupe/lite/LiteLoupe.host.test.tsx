import { act, fireEvent, render, screen } from '@testing-library/react';
import { giveKeys } from '@weasel-js/react/testing/giveKeys';
import { StrictMode, useRef } from 'react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createPixelSource } from '../sources/pixelSource';
import { LiteLoupe, type LiteLoupeProps } from './LiteLoupe';
import { useHostMoves } from './useHostMoves';

const realGetContext = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  if (!document.elementsFromPoint) document.elementsFromPoint = () => [];
});
afterAll(() => {
  HTMLCanvasElement.prototype.getContext = realGetContext;
});

const source = () => {
  const canvas = document.createElement('canvas');
  return createPixelSource<unknown>({ source: () => canvas, onFrame: () => {} });
};
const bubble = () => document.querySelector<HTMLElement>('.lk-loupe');
const hover = (el: HTMLElement) => fireEvent.pointerMove(el, { clientX: 40, clientY: 25 });

/** A lens on an external ref whose element is `host`'s, or none while `host` is null. */
function Page({
  host,
  lens,
  ...rest
}: { host: 'a' | 'b' | null; lens: ReturnType<typeof source> } & Omit<LiteLoupeProps, 'hostRef'>) {
  const ref = useRef<HTMLDivElement | null>(null);
  return (
    <>
      {host && <div key={host} ref={ref} data-testid={host} />}
      <LiteLoupe hostRef={ref} source={lens} enabled {...rest} />
    </>
  );
}

describe('<LiteLoupe> on an external ref', () => {
  it('tracks a host mounted behind the ref after the lens', () => {
    const lens = source();
    const { rerender } = render(<Page host={null} lens={lens} />);
    rerender(<Page host="a" lens={lens} />);
    hover(screen.getByTestId('a'));
    expect(bubble()).not.toBeNull();
  });

  it('moves to a host swapped in behind the same ref, and leaves the old one', () => {
    const lens = source();
    const { rerender } = render(<Page host="a" lens={lens} />);
    const old = screen.getByTestId('a');
    rerender(<Page host="b" lens={lens} />);
    hover(old);
    expect(bubble()).toBeNull();
    hover(screen.getByTestId('b'));
    expect(bubble()).not.toBeNull();
  });

  it.each([
    ['removed', null],
    ['replaced', 'b'],
  ] as const)('puts the lens away when the hovered host is %s', (_, next) => {
    const lens = source();
    const onLens = vi.fn();
    const { rerender } = render(<Page host="a" lens={lens} onLens={onLens} />);
    hover(screen.getByTestId('a'));
    expect(bubble()).not.toBeNull();
    rerender(<Page host={next} lens={lens} onLens={onLens} />);
    expect(bubble()).toBeNull();
    expect(onLens).toHaveBeenLastCalledWith(null);
  });

  it('puts a peeked lens away with its host while the key is held', () => {
    const lens = source();
    const { rerender } = render(<Page host="a" lens={lens} enabled={false} />);
    hover(screen.getByTestId('a'));
    giveKeys(screen.getByTestId('a'));
    act(() => {
      fireEvent.keyDown(window, { key: 'Alt' });
    });
    expect(bubble()).not.toBeNull();
    rerender(<Page host="b" lens={lens} enabled={false} />);
    expect(bubble()).toBeNull();
  });

  it('keeps a live hover through StrictMode’s remount of an unchanged host', () => {
    const lens = source();
    const { rerender } = render(<Page host="a" lens={lens} />, { wrapper: StrictMode });
    hover(screen.getByTestId('a'));
    rerender(<Page host="a" lens={lens} />);
    expect(bubble()).not.toBeNull();
  });

  it('watches a host swapped in behind the ref for moves while it is on', async () => {
    const observed = new Set<Element>();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(el: Element) {
          observed.add(el);
        }
        unobserve(el: Element) {
          observed.delete(el);
        }
        disconnect() {}
      },
    );
    function Watched({ host }: { host: 'a' | 'b' }) {
      const ref = useRef<HTMLDivElement | null>(null);
      useHostMoves(ref, true, () => {});
      return <div key={host} ref={ref} data-testid={host} />;
    }
    try {
      const { rerender } = render(<Watched host="a" />);
      rerender(<Watched host="b" />);
      await new Promise((r) => setTimeout(r, 0));
      expect([...observed]).toEqual([screen.getByTestId('b')]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
