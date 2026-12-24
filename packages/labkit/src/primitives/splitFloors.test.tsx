import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { splitFloors, useZoneWidth } from './splitFloors';

const watched = new Map<Element, Set<(width: number) => void>>();

beforeEach(() => {
  watched.clear();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly offs: (() => void)[] = [];
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe(el: Element) {
        const report = (width: number) =>
          this.callback(
            [{ target: el, contentRect: { width } } as ResizeObserverEntry],
            this as unknown as ResizeObserver,
          );
        const on = watched.get(el) ?? new Set();
        watched.set(el, on.add(report));
        this.offs.push(() => on.delete(report));
      }
      disconnect() {
        for (const off of this.offs) off();
      }
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const report = (el: Element, width: number) =>
  act(async () => {
    for (const hear of watched.get(el) ?? []) hear(width);
  });

/** A host and a zone filling it, whose first read of `clientWidth` is what each was given. */
function mount(client: { host: number; zone: number }, style: { host?: string; zone?: string }) {
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function (this: Element) {
    return this.id === 'host' ? client.host : this.id === 'zone' ? client.zone : 0;
  });
  const seen: (number | null)[] = [];
  function Strip() {
    const [width, ref] = useZoneWidth(undefined);
    seen.push(width);
    return (
      <div ref={ref}>
        <div id="zone" data-node-container="" />
      </div>
    );
  }
  const host = document.createElement('div');
  host.id = 'host';
  host.style.cssText = style.host ?? '';
  document.body.append(host);
  const sheet = document.createElement('style');
  sheet.textContent = `#zone { ${style.zone ?? ''} }`;
  host.before(sheet);
  const { container } = render(<Strip />, { container: host });
  const zone = container.querySelector('#zone') as HTMLElement;
  return { host, zone, width: () => seen.at(-1) };
}

it('first measures a bordered host as its observer will', async () => {
  const { host, width } = mount({ host: 290, zone: 290 }, { host: 'border: 5px solid' });
  expect(width()).toBe(290);
  await report(host, 290);
  expect(width()).toBe(290);
});

/** jsdom lays nothing out, so says of no element that it has a box. */
const giveBoxes = (count: number) =>
  vi
    .spyOn(Element.prototype, 'getClientRects')
    .mockReturnValue(Array.from({ length: count }, () => new DOMRect()) as unknown as DOMRectList);

it('takes a zero an observer reports of a box as a width', async () => {
  giveBoxes(1);
  const { host, zone, width } = mount({ host: 500, zone: 500 }, {});
  await report(zone, 500);
  await report(host, 0);
  expect(width()).toBe(0);
  expect(splitFloors(0, true, 140, 160)).toEqual({ sidebar: 0, content: 0 });
});

it('takes a zero an observer reports of an element with no box as no measurement', async () => {
  giveBoxes(0);
  const { host, zone, width } = mount({ host: 500, zone: 500 }, {});
  await report(zone, 0);
  await report(host, 0);
  expect(width()).toBeNull();
});

it('widens with the zone when its padding goes and its host stays as it was', async () => {
  const { zone, width } = mount({ host: 250, zone: 250 }, { zone: 'padding: 0 50px' });
  expect(width()).toBe(150);
  zone.style.padding = '0';
  await report(zone, 250);
  expect(width()).toBe(250);
});
