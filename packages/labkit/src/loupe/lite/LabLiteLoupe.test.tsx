import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { createLabLoupeSwitch, LabLoupeSwitchContext } from '../../trial/loupeSwitch';
import { LensRegionsContext, useLensRegion } from '../regions/lensRegionContext';
import { createLensRegions } from '../regions/lensRegions';
import type { LensSource } from '../sources/lensSource';
import { LabLiteLoupe } from './LabLiteLoupe';

beforeAll(() => {
  if (!document.elementsFromPoint) document.elementsFromPoint = () => [];
});
afterEach(() => vi.restoreAllMocks());

const base = {
  label: () => 'Test',
  status: () => true as const,
  subscribe: () => () => {},
  attach: () => ({ update: () => {}, detach: () => {} }),
};
/** A Live region that draws DOM and samples nothing. */
const liveOnly: LensSource<unknown> = { ...base, kind: 'live', produces: 'dom' };
/** Pixels whose color at a client point is its rounded x. */
const pixels: LensSource<unknown> = {
  ...base,
  kind: 'pixels',
  produces: 'pixels',
  capture: async () => ({ reason: 'no test capture' }),
  sample: (client) => `#${Math.round(client.x)}`,
};
const OUTER = { pixels };
const INNER = { live: liveOnly };

function Regions() {
  const outer = useRef<HTMLDivElement | null>(null);
  const inner = useRef<HTMLDivElement | null>(null);
  useLensRegion(outer, OUTER);
  useLensRegion(inner, INNER);
  return (
    <div ref={outer}>
      <div ref={inner} data-testid="inner" />
    </div>
  );
}

function renderLab() {
  const lab = createLabLoupeSwitch();
  render(
    <LabLoupeSwitchContext.Provider value={lab}>
      <LensRegionsContext.Provider value={createLensRegions<unknown>()}>
        <div className="lk-lab__body" data-testid="body">
          <Regions />
          <LabLiteLoupe />
        </div>
      </LensRegionsContext.Provider>
    </LabLoupeSwitchContext.Provider>,
  );
  vi.spyOn(document, 'elementsFromPoint').mockReturnValue([screen.getByTestId('inner')]);
  return lab;
}

it('samples the readable pixels behind a Live region that has no color to give', () => {
  expect(renderLab().sample({ x: 40, y: 25 })).toBe('#40');
});

it('samples what the lens shows at a point it covers, and the page anywhere else', () => {
  const lab = renderLab();
  act(() => lab.setOn(true));
  fireEvent.pointerMove(screen.getByTestId('body'), { clientX: 100, clientY: 100 });
  // 60 px right of the middle at 6x: 10 px right of the reticle.
  expect(lab.sample({ x: 160, y: 100 })).toBe('#110');
  expect(lab.sample({ x: 300, y: 100 })).toBe('#300');
  // Another document's point is none of this lens's.
  const popout = document.implementation.createHTMLDocument();
  expect(lab.sample({ x: 160, y: 100 }, popout)).not.toBe('#110');
  act(() => lab.setOn(false));
  expect(lab.sample({ x: 160, y: 100 })).toBe('#160');
});

it('keeps the lab loupe enabled when the region registry changes', () => {
  const lab = createLabLoupeSwitch();
  const view = (regions = createLensRegions<unknown>()) => (
    <LabLoupeSwitchContext.Provider value={lab}>
      <LensRegionsContext.Provider value={regions}>
        <div className="lk-lab__body" data-testid="body">
          <Regions />
          <LabLiteLoupe />
        </div>
      </LensRegionsContext.Provider>
    </LabLoupeSwitchContext.Provider>
  );
  const { rerender } = render(view());
  vi.spyOn(document, 'elementsFromPoint').mockReturnValue([screen.getByTestId('inner')]);
  act(() => lab.setOn(true));
  rerender(view());
  expect(lab.on()).toBe(true);
  expect(lab.sample({ x: 40, y: 25 })).toBe('#40');
});
