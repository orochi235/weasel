import { cleanup, render } from '@testing-library/react';
import { StrictMode, useRef } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import type { LensSource } from '../sources/lensSource';
import { LensRegionsContext, useLensRegion } from './lensRegionContext';
import { createLensRegions } from './lensRegions';

const live = { kind: 'live' } as LensSource<null>;
const SOURCES = { live };

function Host({ k }: { k: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useLensRegion(ref, { ...SOURCES });
  return <div key={k} ref={ref} data-k={k} />;
}

afterEach(cleanup);

describe('useLensRegion', () => {
  it('moves the declaration to the element its ref names after a keyed replacement', () => {
    const regions = createLensRegions<null>();
    const shown = (k: string) => (
      <StrictMode>
        <LensRegionsContext.Provider value={regions as never}>
          <Host k={k} />
        </LensRegionsContext.Provider>
      </StrictMode>
    );
    const { container, rerender, unmount } = render(shown('a'));
    const first = container.querySelector('[data-k="a"]');
    expect(regions.all().map((r) => r.element)).toEqual([first]);
    const observed: number[] = [];
    regions.subscribe(() => observed.push(regions.all().length));
    rerender(shown('a'));
    expect(observed).not.toContain(0);
    rerender(shown('b'));
    const second = container.querySelector('[data-k="b"]');
    expect(second).not.toBe(first);
    expect(regions.all().map((r) => r.element)).toEqual([second]);
    unmount();
    expect(regions.all()).toEqual([]);
  });
});
