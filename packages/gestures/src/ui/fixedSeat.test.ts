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

/**
 * Draws every `position: fixed` box at client `origin` plus its `left`/`top` times `scale`, as a containing block with
 * that corner and scale would; jsdom lays nothing out. Returns the boxes it drew, by the element they were drawn in.
 */
function drawFixed(
  origin: { x: number; y: number }, scale: { x: number; y: number }, proto: Element = Element.prototype,
): Element[] {
  const parents: Element[] = [];
  const real = proto.getBoundingClientRect;
  vi.spyOn(proto, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const style = (this as HTMLElement).style;
    if (style?.position !== 'fixed') return real.call(this);
    parents.push(this.parentElement!);
    const x = origin.x + parseFloat(style.left) * scale.x;
    const y = origin.y + parseFloat(style.top) * scale.y;
    return DOMRect.fromRect({ x, y, width: 0, height: 0 });
  });
  return parents;
}

describe('fixedSeat', () => {
  it('seats on the body at the viewport origin when nothing above is a host', () => {
    expect(fixedSeat(mount('<i id="from"></i>'))).toEqual({ host: document.body, left: 0, top: 0, scale: { x: 1, y: 1 } });
  });

  it('measures in the nearest host, and leaves nothing behind there', () => {
    const from = mount('<div data-wzl-theme="x" id="h"><i id="from"></i></div>');
    const host = document.getElementById('h')!;
    const drawnIn = drawFixed({ x: 40, y: 25 }, { x: 2, y: 2 });
    expect(fixedSeat(from)).toEqual({ host, left: 40, top: 25, scale: { x: 2, y: 2 } });
    expect(new Set(drawnIn)).toEqual(new Set([host]));
    expect(host.children).toHaveLength(1);
  });

  it('answers a negative scale on an axis a reflection runs backward', () => {
    const from = mount('<div data-wzl-theme="x" id="h"><i id="from"></i></div>');
    drawFixed({ x: 300, y: 10 }, { x: -1, y: 1 });
    expect(fixedSeat(from)).toMatchObject({ left: 300, top: 10, scale: { x: -1, y: 1 } });
  });

  it('reads an axis it cannot measure as unscaled', () => {
    const from = mount('<div data-wzl-theme="x" id="h"><i id="from"></i></div>');
    drawFixed({ x: 12, y: 7 }, { x: 0, y: 3 });
    expect(fixedSeat(from)).toMatchObject({ left: 12, top: 7, scale: { x: 1, y: 3 } });
  });

  it("seats in the element's own document", () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.body.innerHTML = '<i id="from"></i>';
    drawFixed({ x: 5, y: -30 }, { x: 1, y: 1 }, (frame.contentWindow as unknown as typeof globalThis).Element.prototype);
    expect(fixedSeat(doc.getElementById('from'))).toEqual({ host: doc.body, left: 5, top: -30, scale: { x: 1, y: 1 } });
  });
});
