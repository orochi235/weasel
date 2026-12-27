import { act, fireEvent, render, screen } from '@testing-library/react';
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
    ...(kind !== 'live'
      ? { produces: 'pixels', capture: async () => ({ reason: 'no test capture' }) }
      : { produces: 'dom' }),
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
    slotScale: { x: 1, y: 1 },
    conditions: null,
    dpr: 1,
  });
  expect(seen).toEqual(['outer live', 'outer live']);
});

it('routes a region’s Pixels source first under mode="pixel", and its Live one by default', () => {
  const seen: string[] = [];
  const regions = createLensRegions<unknown>();
  const both = { live: named('live', 'live', seen), pixels: named('pixels', 'pixels', seen) };
  function Region() {
    const ref = useRef<HTMLDivElement | null>(null);
    useLensRegion(ref, both);
    return <div ref={ref} data-testid="region" />;
  }
  function Host({ mode }: { mode?: 'vector' | 'pixel' }) {
    const ref = useRef<HTMLDivElement | null>(null);
    return (
      <div ref={ref} data-testid={`host-${mode ?? 'vector'}`}>
        <LiteLoupe hostRef={ref} enabled mode={mode} />
      </div>
    );
  }
  render(
    <LensRegionsContext.Provider value={regions}>
      <Region />
      <Host mode="pixel" />
      <Host />
    </LensRegionsContext.Provider>,
  );
  vi.spyOn(document, 'elementsFromPoint').mockReturnValue([screen.getByTestId('region')]);
  fireEvent.pointerMove(screen.getByTestId('host-pixel'), { clientX: 40, clientY: 25 });
  expect(seen).toEqual(['pixels']);
  fireEvent.pointerMove(screen.getByTestId('host-vector'), { clientX: 40, clientY: 25 });
  expect(seen).toEqual(['pixels', 'live']);
});

it('routes a still lens again when the host resizes and another region now lies under it', () => {
  const seen: string[] = [];
  const regions = createLensRegions<unknown>();
  const a = { live: named('a', 'live', seen) };
  const b = { live: named('b', 'live', seen) };
  function Regions() {
    const left = useRef<HTMLDivElement | null>(null);
    const right = useRef<HTMLDivElement | null>(null);
    useLensRegion(left, a);
    useLensRegion(right, b);
    return (
      <>
        <div ref={left} data-testid="a" />
        <div ref={right} data-testid="b" />
      </>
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
  const probe = vi.spyOn(document, 'elementsFromPoint');
  probe.mockReturnValue([screen.getByTestId('a')]);
  fireEvent.pointerMove(screen.getByTestId('host'), { clientX: 40, clientY: 25 });
  expect(seen).toEqual(['a']);
  probe.mockReturnValue([screen.getByTestId('b')]);
  act(() => {
    window.dispatchEvent(new Event('resize'));
  });
  expect(seen).toEqual(['a', 'b']);
});

it('picks inside the lens from the region it shows, where the point it maps to lies in another', () => {
  const regions = createLensRegions<unknown>();
  const a = { live: { ...named('a', 'live', []), sample: () => '#aaaaaa' } };
  const b = { live: { ...named('b', 'live', []), sample: () => '#bbbbbb' } };
  const onPick = vi.fn();
  function Page() {
    const left = useRef<HTMLDivElement | null>(null);
    const right = useRef<HTMLDivElement | null>(null);
    const host = useRef<HTMLDivElement | null>(null);
    useLensRegion(left, a);
    useLensRegion(right, b);
    return (
      <div ref={host} data-testid="host">
        <div ref={left} data-testid="a" />
        <div ref={right} data-testid="b" />
        <LiteLoupe
          hostRef={host}
          enabled
          dropping
          onPick={onPick}
          place={() => ({ center: { x: 95, y: 50 }, width: 80, height: 80, factor: 2 })}
        />
      </div>
    );
  }
  render(
    <LensRegionsContext.Provider value={regions}>
      <Page />
    </LensRegionsContext.Provider>,
  );
  // `a` lies left of x = 100 and `b` right of it.
  vi.spyOn(document, 'elementsFromPoint').mockImplementation((x) => [
    screen.getByTestId(x < 100 ? 'a' : 'b'),
  ]);
  const host = screen.getByTestId('host');
  const click = (clientX: number) => {
    const at = { button: 0, pointerId: 1, clientX, clientY: 50 };
    fireEvent.pointerMove(host, at);
    fireEvent.pointerDown(host, at);
    fireEvent.pointerUp(host, at);
    fireEvent.click(host, at);
  };
  // Shown 30 px right of the middle at 2x: 15 px right of the reticle, at x = 110.
  click(125);
  expect(onPick).toHaveBeenLastCalledWith('#aaaaaa');
  // Past the lens's edge the click reads what lies under it.
  click(140);
  expect(onPick).toHaveBeenLastCalledWith('#bbbbbb');
});

it('routes and samples a still lens again as a region under it comes off data-pending, or scrolls inside', async () => {
  const seen: string[] = [];
  const regions = createLensRegions<unknown>();
  let color = '#111111';
  const story = { live: { ...named('story', 'live', seen), sample: () => color } };
  const onColorChange = vi.fn();
  function Page() {
    const host = useRef<HTMLDivElement | null>(null);
    const region = useRef<HTMLDivElement | null>(null);
    useLensRegion(region, story);
    return (
      <div ref={host} data-testid="host">
        <div ref={region} data-testid="story" data-pending="" />
        <LiteLoupe hostRef={host} enabled onColorChange={onColorChange} />
      </div>
    );
  }
  render(
    <LensRegionsContext.Provider value={regions}>
      <Page />
    </LensRegionsContext.Provider>,
  );
  const region = screen.getByTestId('story');
  vi.spyOn(document, 'elementsFromPoint').mockImplementation(() =>
    region.hasAttribute('data-pending') ? [] : [region],
  );
  const scroller = region.attachShadow({ mode: 'open' }).appendChild(document.createElement('div'));
  fireEvent.pointerMove(screen.getByTestId('host'), { clientX: 40, clientY: 25 });
  expect(seen).toEqual([]);
  await act(async () => region.removeAttribute('data-pending'));
  expect(seen).toEqual(['story']);
  expect(onColorChange).toHaveBeenLastCalledWith('#111111');
  color = '#222222';
  act(() => {
    scroller.dispatchEvent(new Event('scroll'));
  });
  expect(onColorChange).toHaveBeenLastCalledWith('#222222');
});
