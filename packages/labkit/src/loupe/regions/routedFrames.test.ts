import { afterEach, expect, it, vi } from 'vitest';
import type { LensSource, LensSourceRequest } from '../sources/lensSource';
import { createLensRegions } from './lensRegions';
import { createRoutedSource } from './routedSource';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

it('routes every lens operation in the client coordinates of a region inside a scaled frame', async () => {
  const outer = document.body.appendChild(document.createElement('div'));
  const slot = document.body.appendChild(document.createElement('div'));
  const frame = outer.appendChild(document.createElement('iframe'));
  frame.style.border = '0';
  vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, 30, 200, 100));
  Object.defineProperties(frame, { offsetWidth: { value: 100 }, offsetHeight: { value: 50 } });
  const doc = frame.contentDocument;
  if (!doc) throw new Error('Expected a same-origin document');
  const region = doc.body.appendChild(doc.createElement('div'));
  const hit = vi.fn(() => [region, doc.body]);
  doc.elementsFromPoint = hit;
  doc.elementFromPoint = () => region;
  if (!document.elementsFromPoint) document.elementsFromPoint = () => [];
  vi.spyOn(document, 'elementsFromPoint').mockReturnValue([frame, outer]);

  const request: LensSourceRequest<null> = {
    lensId: 'frame',
    reticle: { x: 60, y: 50 },
    factor: 4,
    size: { width: 40, height: 40 },
    slotScale: { x: 1, y: 1 },
    conditions: null,
    dpr: 1,
  };
  const mapped = { ...request, reticle: { x: 20, y: 10 }, factor: 8, doc };
  const update = vi.fn();
  const source = {
    kind: 'pixels',
    produces: 'pixels',
    producesAt: vi.fn(() => 'pixels' as const),
    status: vi.fn(() => true as const),
    label: vi.fn(() => 'Frame'),
    sample: vi.fn(() => '#123456'),
    subscribe: () => () => {},
    attach: vi.fn(() => ({ update, detach: () => {} })),
    capture: vi.fn(async () => ({ reason: 'Frame capture' })),
  } satisfies LensSource<null>;
  const regions = createLensRegions<null>();
  const release = regions.register(region, { pixels: source });
  regions.register(outer, { pixels: { ...source, label: () => 'Outer' } });
  const routed = createRoutedSource(regions, 'pixels', null);
  const cell = routed.attach(slot, request);
  expect(source.attach).toHaveBeenCalledWith(slot, mapped);
  expect(hit).toHaveBeenCalledWith(20, 10);
  expect(source.status).toHaveBeenCalledWith(mapped);
  cell.update(request);
  expect(update).toHaveBeenCalledWith(mapped);
  expect(routed.label(request)).toBe('Frame');
  expect(source.label).toHaveBeenCalledWith(mapped);
  expect(routed.producesAt?.(request)).toBe('pixels');
  expect(source.producesAt).toHaveBeenCalledWith(mapped);
  expect(await routed.capture?.(request)).toEqual({ reason: 'Frame capture' });
  expect(source.capture).toHaveBeenCalledWith(mapped);
  expect(routed.sample?.({ x: 64, y: 56 }, request)).toBe('#123456');
  expect(source.sample).toHaveBeenLastCalledWith({ x: 22, y: 13 }, mapped, doc);
  expect(routed.sample?.(request.reticle)).toBe('#123456');
  expect(source.sample).toHaveBeenLastCalledWith(mapped.reticle, undefined, doc);
  release();
  expect(routed.label(request)).toBe('Outer');
  cell.detach();
});
