// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fixedSeat, nearestPortalHost, subscribePortalHosts } from './fixedSeat';

afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks(); });

function mount(html: string): HTMLElement {
  document.body.innerHTML = html;
  return document.getElementById('from')!;
}

describe('nearestPortalHost', () => {
  it('is the nearest themed or opted-in ancestor, and null when there is none', () => {
    expect(nearestPortalHost(mount('<div data-wzl-theme="x"><div data-wzl-portal-host id="h"><i id="from"></i></div></div>'))?.id).toBe('h');
    expect(nearestPortalHost(mount('<i id="from"></i>'))).toBeNull();
    expect(nearestPortalHost(null)).toBeNull();
  });

  it('steps out of a shadow root to its host, and from slotted content into its slot', () => {
    document.body.innerHTML = '<div data-wzl-theme="x" id="h"><span id="outer"><i id="slotted"></i></span></div>';
    const outer = document.getElementById('outer')!;
    const root = outer.attachShadow({ mode: 'open' });
    root.innerHTML = '<div data-wzl-portal-host id="inner"><slot></slot></div><i id="deep"></i>';
    expect(nearestPortalHost(root.getElementById('deep'))?.id).toBe('h');
    expect(nearestPortalHost(document.getElementById('slotted'))?.id).toBe('inner');
  });
});

describe('nearestPortalHost, past what draws no children', () => {
  it.each([
    ['a canvas', '<canvas data-wzl-theme="x" id="from"></canvas>'],
    ['an image', '<img data-wzl-portal-host id="from">'],
    ['an SVG', '<svg data-wzl-mode="dark"><foreignObject data-wzl-theme="x"><i id="from"></i></foreignObject></svg>'],
  ])('passes over %s', (_, inner) => {
    expect(nearestPortalHost(mount(`<div data-wzl-theme="y" id="h">${inner}</div>`))?.id).toBe('h');
    expect(fixedSeat(mount(inner)).host).toBe(document.body);
  });
});

describe('subscribePortalHosts', () => {
  it('tells a subscriber when an element becomes or stops being a host, and stops once it unsubscribes', async () => {
    const from = mount('<div id="wrap"><i id="from"></i></div>');
    const onChange = vi.fn();
    const stop = subscribePortalHosts(from, onChange);
    from.parentElement!.setAttribute('data-wzl-theme', 'x');
    await Promise.resolve();
    expect(onChange).toHaveBeenCalledTimes(1);
    from.parentElement!.setAttribute('title', 'not a host attribute');
    await Promise.resolve();
    expect(onChange).toHaveBeenCalledTimes(1);
    stop();
    from.parentElement!.removeAttribute('data-wzl-theme');
    await Promise.resolve();
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('subscribePortalHosts, from inside a shadow root', () => {
  it('hears a host attribute change inside the open shadow root and on a host outside it', async () => {
    document.body.innerHTML = '<div id="outside"><span id="shadow"></span></div>';
    const root = document.getElementById('shadow')!.attachShadow({ mode: 'open' });
    root.innerHTML = '<div id="wrap"><i id="from"></i></div>';
    const from = root.getElementById('from')!;
    const onChange = vi.fn();
    const stop = subscribePortalHosts(from, onChange);
    root.getElementById('wrap')!.setAttribute('data-wzl-portal-host', '');
    await Promise.resolve();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(nearestPortalHost(from)?.id).toBe('wrap');
    document.getElementById('outside')!.setAttribute('data-wzl-theme', 'x');
    await Promise.resolve();
    expect(onChange).toHaveBeenCalledTimes(2);
    stop();
    root.getElementById('wrap')!.removeAttribute('data-wzl-portal-host');
    document.getElementById('outside')!.removeAttribute('data-wzl-theme');
    await Promise.resolve();
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});

type Vec = { x: number; y: number };
const diagonal = (scale: Vec): { x: Vec; y: Vec } => ({ x: { x: scale.x, y: 0 }, y: { x: 0, y: scale.y } });

/**
 * Draws every `position: fixed` box at client `origin` plus its `left`/`top` mapped by `axes` (where a CSS px along
 * each lands), as a containing block with that corner and transform would; jsdom lays nothing out. Returns the boxes
 * it drew, by the element they were drawn in.
 */
function drawFixed(origin: Vec, axes: { x: Vec; y: Vec }, proto: Element = Element.prototype): Element[] {
  const parents: Element[] = [];
  const real = proto.getBoundingClientRect;
  vi.spyOn(proto, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const style = (this as HTMLElement).style;
    if (style?.position !== 'fixed') return real.call(this);
    parents.push(this.parentElement!);
    const [left, top] = [parseFloat(style.left), parseFloat(style.top)];
    const x = origin.x + left * axes.x.x + top * axes.y.x;
    const y = origin.y + left * axes.x.y + top * axes.y.y;
    return DOMRect.fromRect({ x, y, width: 0, height: 0 });
  });
  return parents;
}

describe('fixedSeat', () => {
  it('seats on the body at the viewport origin when nothing above is a host', () => {
    expect(fixedSeat(mount('<i id="from"></i>'))).toMatchObject({ host: document.body, left: 0, top: 0, scale: { x: 1, y: 1 } });
  });

  it('measures in the nearest host, and leaves nothing behind there', () => {
    const from = mount('<div data-wzl-theme="x" id="h"><i id="from"></i></div>');
    const host = document.getElementById('h')!;
    const drawnIn = drawFixed({ x: 40, y: 25 }, diagonal({ x: 2, y: 2 }));
    expect(fixedSeat(from)).toMatchObject({ host, left: 40, top: 25, scale: { x: 2, y: 2 } });
    expect(new Set(drawnIn)).toEqual(new Set([host]));
    expect(host.children).toHaveLength(1);
  });

  it('answers a negative scale on an axis a reflection runs backward', () => {
    const from = mount('<div data-wzl-theme="x" id="h"><i id="from"></i></div>');
    drawFixed({ x: 300, y: 10 }, diagonal({ x: -1, y: 1 }));
    expect(fixedSeat(from)).toMatchObject({ left: 300, top: 10, scale: { x: -1, y: 1 } });
  });

  it('reads an axis it cannot measure as unscaled', () => {
    const from = mount('<div data-wzl-theme="x" id="h"><i id="from"></i></div>');
    drawFixed({ x: 12, y: 7 }, diagonal({ x: 0, y: 3 }));
    expect(fixedSeat(from)).toMatchObject({ left: 12, top: 7, scale: { x: 1, y: 3 } });
  });

  it.each([
    ['a rotation', { x: { x: 0, y: 2 }, y: { x: -2, y: 0 } }],
    ['a skew', { x: { x: 1, y: 0 }, y: { x: 0.5, y: 1 } }],
    ['a rotation and a reflection', { x: { x: 0, y: -1 }, y: { x: -1, y: 0 } }],
  ])('places a client point through the whole map under %s', (_, axes) => {
    const from = mount('<div data-wzl-theme="x" id="h"><i id="from"></i></div>');
    const origin = { x: 200, y: 50 };
    drawFixed(origin, axes);
    const seat = fixedSeat(from);
    expect(seat.axes).toEqual(axes);
    const local = seat.toLocal(260, 20);
    expect(origin.x + local.x * axes.x.x + local.y * axes.y.x).toBeCloseTo(260, 9);
    expect(origin.y + local.x * axes.x.y + local.y * axes.y.y).toBeCloseTo(20, 9);
  });

  it("seats in the element's own document", () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.body.innerHTML = '<i id="from"></i>';
    drawFixed({ x: 5, y: -30 }, diagonal({ x: 1, y: 1 }), (frame.contentWindow as unknown as typeof globalThis).Element.prototype);
    expect(fixedSeat(doc.getElementById('from'))).toMatchObject({ host: doc.body, left: 5, top: -30, scale: { x: 1, y: 1 } });
  });
});
