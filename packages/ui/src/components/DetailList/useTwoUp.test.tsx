import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DetailList, DetailRow } from './DetailList';

describe('DetailList columns="auto"', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sets two to a line from its own measured width, so a parent sized by its content cannot collapse it', () => {
    let resize: (target: Element, width: number) => void = () => {};
    vi.stubGlobal('ResizeObserver', class {
      constructor(cb: ResizeObserverCallback) {
        resize = (target, width) => {
          const size = [{ inlineSize: width, blockSize: 0 }];
          cb([{
            target, contentBoxSize: size, borderBoxSize: size, devicePixelContentBoxSize: size,
            contentRect: new DOMRectReadOnly(0, 0, width, 0),
          }], this as unknown as ResizeObserver);
        };
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    });
    const { container } = render(
      <DetailList columns="auto"><DetailRow label="a">1</DetailRow><DetailRow label="b">2</DetailRow></DetailList>,
    );
    const dl = container.querySelector('dl')!;
    expect(dl.hasAttribute('data-two-up')).toBe(false);
    act(() => resize(dl, 400));
    expect(dl.hasAttribute('data-two-up')).toBe(true);
    act(() => resize(dl, 200));
    expect(dl.hasAttribute('data-two-up')).toBe(false);
  });

  it('puts no size containment in the way of its content', () => {
    const css = readFileSync(resolve(__dirname, 'DetailList.module.css'), 'utf8');
    expect(css).not.toMatch(/container-type/);
  });
});
