import { afterEach, expect, it, vi } from 'vitest';
import { blockFrame, clientToBlock, containingBlock, inBlockUnits } from './blockFrame';

const hosts: HTMLElement[] = [];
function hostWith(css: string): HTMLElement {
  const host = document.createElement('div');
  host.style.cssText = css;
  document.body.append(host);
  hosts.push(host);
  return host;
}

afterEach(() => {
  for (const host of hosts.splice(0)) host.remove();
});

it('finds the absolute containing block through a static zoom wrapper', () => {
  const host = hostWith('position: relative');
  const wrapper = document.createElement('div');
  wrapper.style.zoom = '2';
  const child = document.createElement('div');
  child.style.position = 'absolute';
  wrapper.append(child);
  host.append(wrapper);
  expect(containingBlock(child)).toBe(host);
});

it('keeps an unzoomed border and scroll correction for a zoomed overlay', () => {
  const host = hostWith('position: relative; border: 20px solid; overflow: auto; width: 80px; height: 80px');
  const content = document.createElement('div');
  content.style.width = '200px';
  const child = document.createElement('div');
  child.style.cssText = 'position: absolute; zoom: 2; top: 0; left: 0';
  host.append(content, child);
  host.scrollLeft = 10;
  const { x, y } = child.getBoundingClientRect();
  expect(clientToBlock({ x, y }, blockFrame(host, child))).toEqual({ x: 0, y: 0 });
});

it.each([
  'width: 16px; height: 16px; transform: scale(.95)',
  'width: 0; height: 0; transform: scale(2)',
  'width: 16px; height: 16px; transform: scaleX(-1)',
  'width: 20px; height: 30px; rotate: 90deg; scale: 2 3',
])('inverts positioned offsets under %s', (style) => {
  const ancestor = hostWith('transform: translate(10px, 20px) scale(1.5); zoom: 1.25');
  const host = document.createElement('div');
  host.style.cssText = `position: relative; ${style}`;
  const child = document.createElement('div');
  child.style.cssText = 'position: absolute; left: 40px; top: 30px; width: 0; height: 0';
  host.append(child);
  ancestor.append(host);
  const rect = child.getBoundingClientRect();
  const frame = blockFrame(host, child);
  const position = clientToBlock(rect, frame);
  expect(position.x).toBeCloseTo(40);
  expect(position.y).toBeCloseTo(30);
  const mapped = inBlockUnits(rect, frame);
  expect(mapped.x - frame.left).toBeCloseTo(40);
  expect(mapped.y - frame.top).toBeCloseTo(30);
});

it('keeps placement finite during scale-in at zero', () => {
  const host = hostWith('position: relative; transform: scale(0)');
  const point = clientToBlock({ x: 40, y: 30 }, blockFrame(host));
  expect(Number.isFinite(point.x) && Number.isFinite(point.y)).toBe(true);
});

it.each(['', 'transform: scaleX(-1)', 'rotate: 90deg'])('inverts offsets in a foreignObject its viewBox enlarges, under "%s"', (style) => {
  const outer = hostWith('position: relative');
  outer.innerHTML = `<svg width="400" height="400" viewBox="0 0 200 200"><foreignObject width="200" height="200">
    <div style="position: relative; width: 100px; height: 80px; ${style}">
      <div style="position: absolute; left: 40px; top: 30px; width: 0; height: 0"></div>
    </div></foreignObject></svg>`;
  const child = outer.querySelector<HTMLElement>('foreignObject > div > div')!;
  const position = clientToBlock(child.getBoundingClientRect(), blockFrame(child.parentElement!, child));
  expect(position.x).toBeCloseTo(40);
  expect(position.y).toBeCloseTo(30);
});

it('measures the containing block of HTML directly inside an SVG foreignObject', () => {
  const host = hostWith('');
  host.innerHTML = '<svg width="400" height="400" viewBox="0 0 200 200"><foreignObject x="50" y="20" width="100" height="100"><div><div style="position:absolute;left:40px;top:30px"></div></div></foreignObject></svg>';
  assertOffsets(host.querySelector<HTMLElement>('foreignObject > div > div')!);
});

it('measures a transformed root for fixed children', () => {
  const child = hostWith('position: fixed; left: 40px; top: 30px');
  const root = document.documentElement;
  const previous = root.style.transform;
  root.style.transform = 'scale(.8)';
  try {
    assertOffsets(child);
  } finally {
    root.style.transform = previous;
  }
});

it('measures CSS zoom without currentCSSZoom', () => {
  const host = hostWith('zoom: 2');
  const child = document.createElement('div');
  child.style.cssText = 'position: fixed; left: 40px; top: 30px';
  host.append(child);
  Object.defineProperty(child, 'currentCSSZoom', { value: undefined });
  assertOffsets(child);
});

it('measures projective offsets through a perspective transform', () => {
  const host = hostWith('transform: perspective(500px) rotateY(30deg); width: 200px; height: 100px');
  const child = document.createElement('div');
  child.style.cssText = 'position: absolute; left: 40px; top: 30px';
  host.append(child);
  assertOffsets(child);
});

it('ignores rotation on a non-replaced inline ancestor', () => {
  const host = hostWith('');
  host.innerHTML = '<span style="rotate:15deg"><span style="position:relative"><span style="position:absolute;left:40px;top:30px"></span></span></span>';
  assertOffsets(host.querySelector<HTMLElement>('span > span > span')!);
});

function assertOffsets(child: HTMLElement): void {
  const position = clientToBlock(child.getBoundingClientRect(), blockFrame(containingBlock(child), child));
  expect(position.x).toBeCloseTo(40, 1);
  expect(position.y).toBeCloseTo(30, 1);
}

it('keeps measurement probes out of the host scroll range', () => {
  const host = hostWith('position: relative; overflow: auto; width: 20px; height: 20px');
  const original = Element.prototype.getBoundingClientRect;
  let scrollWidthDuringMeasurement = 0;
  const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    scrollWidthDuringMeasurement = Math.max(scrollWidthDuringMeasurement, host.scrollWidth);
    return original.call(this);
  });
  try {
    blockFrame(host);
    expect(scrollWidthDuringMeasurement).toBe(20);
    expect(host.childElementCount).toBe(0);
  } finally {
    spy.mockRestore();
  }
});
