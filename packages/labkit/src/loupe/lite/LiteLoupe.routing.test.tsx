import { fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { createLabLoupeSources } from '../lens/LabLoupe';
import type { LensSourceKind } from '../lens/lensTypes';
import { LensRegionsContext, useLensRegion } from '../regions/lensRegionContext';
import { createLensRegions } from '../regions/lensRegions';
import type { LensSource } from '../sources/lensSource';
import { LiteLoupe } from './LiteLoupe';

beforeAll(() => {
  if (!document.elementsFromPoint) document.elementsFromPoint = () => [];
});
afterEach(() => vi.restoreAllMocks());

/** A source of `kind` that records each slot it is attached to under `name`. */
function named(name: string, kind: LensSourceKind, seen: string[]): LensSource<unknown> {
  return {
    kind,
    produces: kind === 'live' ? 'dom' : 'pixels',
    label: () => name,
    status: () => true,
    subscribe: () => () => {},
    attach: () => {
      seen.push(name);
      return { update: () => {}, detach: () => {} };
    },
  };
}

it('the lite loupe and the lab’s full loupe pick the same region’s source', () => {
  const seen: string[] = [];
  const regions = createLensRegions<unknown>();
  // An inner region offering only Pixels, inside an outer one offering Live.
  const outerLite = { live: named('outer live', 'live', seen) };
  const innerLite = { pixels: named('inner pixels', 'pixels', seen) };
  function Regions() {
    const outer = useRef<HTMLDivElement | null>(null);
    const inner = useRef<HTMLDivElement | null>(null);
    useLensRegion(outer, outerLite);
    useLensRegion(inner, innerLite);
    return (
      <div ref={outer}>
        <div ref={inner} data-testid="inner" />
      </div>
    );
  }
  function Host() {
    const ref = useRef<HTMLDivElement | null>(null);
    return (
      <div ref={ref} data-testid="host">
        <LiteLoupe hostRef={ref} enabled />
      </div>
    );
  }
  render(
    <LensRegionsContext.Provider value={regions}>
      <Regions />
      <Host />
    </LensRegionsContext.Provider>,
  );
  vi.spyOn(document, 'elementsFromPoint').mockReturnValue([screen.getByTestId('inner')]);
  fireEvent.pointerMove(screen.getByTestId('host'), { clientX: 40, clientY: 25 });

  expect(seen).toEqual(['outer live']);

  const { live } = createLabLoupeSources(regions, named('clone', 'live', seen));
  live.attach(document.createElement('div'), {
    lensId: 'full',
    reticle: { x: 40, y: 25 },
    factor: 2,
    size: { width: 100, height: 100 },
    conditions: null,
    dpr: 1,
  });
  expect(seen).toEqual(['outer live', 'outer live']);
});
