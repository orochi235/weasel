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
});

describe('subscribePortalHosts', () => {
  it('tells a subscriber when an element becomes or stops being a host, and stops once it unsubscribes', async () => {
    const from = mount('<div id="wrap"><i id="from"></i></div>');
    const onChange = vi.fn();
    const stop = subscribePortalHosts(document, onChange);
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

describe('fixedSeat', () => {
  it('seats on the body at the viewport origin when nothing above is a host', () => {
    expect(fixedSeat(mount('<i id="from"></i>'))).toEqual({ host: document.body, left: 0, top: 0, scale: { x: 1, y: 1 } });
  });

  it('seats on the host at the viewport origin when the host leaves fixed boxes to the viewport', () => {
    const from = mount('<div data-wzl-theme="x" id="h"><i id="from"></i></div>');
    expect(fixedSeat(from)).toEqual({ host: document.getElementById('h'), left: 0, top: 0, scale: { x: 1, y: 1 } });
  });

  it("answers the host's own corner when the host contains its fixed descendants", () => {
    const from = mount('<div data-wzl-theme="x" id="h" style="transform: translate(1px, 0)"><i id="from"></i></div>');
    const host = document.getElementById('h')!;
    host.getBoundingClientRect = () => ({ left: 40, top: 25, right: 0, bottom: 0, width: 0, height: 0, x: 40, y: 25, toJSON: () => ({}) });
    expect(fixedSeat(from)).toEqual({ host, left: 40, top: 25, scale: { x: 1, y: 1 } });
  });

  it("answers the corner of a host's ancestor that contains its fixed descendants", () => {
    const from = mount('<div id="a" style="transform: translate(1px, 0)"><div data-wzl-theme="x" id="h"><i id="from"></i></div></div>');
    const outer = document.getElementById('a')!;
    outer.getBoundingClientRect = () => ({ left: 12, top: 7, right: 0, bottom: 0, width: 0, height: 0, x: 12, y: 7, toJSON: () => ({}) });
    expect(fixedSeat(from)).toEqual({ host: document.getElementById('h'), left: 12, top: 7, scale: { x: 1, y: 1 } });
  });

  it('moves the corner with the scroll of a containing block that scrolls, scaled', () => {
    const from = mount('<div data-wzl-theme="x" id="h" style="transform: scale(2); overflow: auto"><i id="from"></i></div>');
    const host = document.getElementById('h')!;
    Object.defineProperty(host, 'offsetWidth', { value: 100 });
    Object.defineProperty(host, 'offsetHeight', { value: 50 });
    host.getBoundingClientRect = () => DOMRect.fromRect({ x: 40, y: 25, width: 200, height: 100 });
    host.scrollLeft = 10;
    host.scrollTop = 300;
    expect(fixedSeat(from)).toEqual({ host, left: 20, top: -575, scale: { x: 2, y: 2 } });
  });

  it('answers the scale the containing block draws its fixed descendants at', () => {
    const from = mount('<div data-wzl-theme="x" id="h" style="transform: scale(2)"><i id="from"></i></div>');
    const host = document.getElementById('h')!;
    Object.defineProperty(host, 'offsetWidth', { value: 100 });
    Object.defineProperty(host, 'offsetHeight', { value: 50 });
    host.getBoundingClientRect = () => DOMRect.fromRect({ x: 40, y: 25, width: 200, height: 100 });
    expect(fixedSeat(from)).toEqual({ host, left: 40, top: 25, scale: { x: 2, y: 2 } });
  });

  it("answers the body's corner when the body contains its fixed descendants", () => {
    document.body.style.transform = 'translate(1px, 0)';
    try {
      document.body.getBoundingClientRect = () => ({ left: 3, top: 4, right: 0, bottom: 0, width: 0, height: 0, x: 3, y: 4, toJSON: () => ({}) });
      expect(fixedSeat(mount('<i id="from"></i>'))).toEqual({ host: document.body, left: 3, top: 4, scale: { x: 1, y: 1 } });
    } finally {
      document.body.style.transform = '';
      delete (document.body as Partial<HTMLElement>).getBoundingClientRect;
    }
  });

  // jsdom's computed style drops these properties, so the style is stubbed for the one ancestor.
  it.each([
    ['scale', '1.5'], ['translate', '4px'], ['rotate', '10deg'],
    ['willChange', 'opacity, transform'], ['willChange', 'filter'],
    ['containerType', 'inline-size'], ['containerType', 'size'], ['contentVisibility', 'auto'],
  ])("answers the corner of an ancestor whose %s is %s, which contains its fixed descendants", (prop, value) => {
    const from = mount('<div id="a"><div data-wzl-theme="x" id="h"><i id="from"></i></div></div>');
    const outer = document.getElementById('a')!;
    outer.getBoundingClientRect = () => DOMRect.fromRect({ x: 12, y: 7 });
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
      const cs = real(el);
      return el === outer ? ({ ...cs, transform: 'none', [prop]: value } as CSSStyleDeclaration) : cs;
    });
    expect(fixedSeat(from)).toMatchObject({ left: 12, top: 7 });
  });

  it.each([
    ['willChange', 'opacity'], ['willChange', 'transform-origin'], ['willChange', 'perspective-origin, opacity'],
    ['willChange', 'contain-intrinsic-size'], ['containerType', 'normal'], ['contentVisibility', 'visible']])(
    'seats at the viewport origin past an ancestor whose %s is %s',
    (prop, value) => {
      const from = mount('<div id="a"><div data-wzl-theme="x" id="h"><i id="from"></i></div></div>');
      const outer = document.getElementById('a')!;
      outer.getBoundingClientRect = () => DOMRect.fromRect({ x: 12, y: 7 });
      const real = window.getComputedStyle.bind(window);
      vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
        const cs = real(el);
        return el === outer ? ({ ...cs, [prop]: value } as CSSStyleDeclaration) : cs;
      });
      expect(fixedSeat(from)).toMatchObject({ left: 0, top: 0 });
    },
  );

  it("answers the containing block's padding corner, inside its border, at its scale", () => {
    const from = mount('<div data-wzl-theme="x" id="h" style="transform: scale(2)"><i id="from"></i></div>');
    const host = document.getElementById('h')!;
    Object.defineProperty(host, 'offsetWidth', { value: 100 });
    Object.defineProperty(host, 'offsetHeight', { value: 50 });
    Object.defineProperty(host, 'clientLeft', { value: 2 });
    Object.defineProperty(host, 'clientTop', { value: 3 });
    host.getBoundingClientRect = () => DOMRect.fromRect({ x: 40, y: 25, width: 200, height: 100 });
    expect(fixedSeat(from)).toEqual({ host, left: 44, top: 31, scale: { x: 2, y: 2 } });
  });

  it.each([['transformStyle', 'preserve-3d'], ['offsetPath', 'path("M0 0 L10 10")']])(
    'answers the corner of an ancestor whose %s is %s',
    (prop, value) => {
      const from = mount('<div id="a"><div data-wzl-theme="x" id="h"><i id="from"></i></div></div>');
      const outer = document.getElementById('a')!;
      outer.getBoundingClientRect = () => DOMRect.fromRect({ x: 12, y: 7 });
      const real = window.getComputedStyle.bind(window);
      vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
        const cs = real(el);
        return el === outer ? ({ ...cs, [prop]: value } as CSSStyleDeclaration) : cs;
      });
      expect(fixedSeat(from)).toMatchObject({ left: 12, top: 7 });
    },
  );

  it.each([['filter', 'invert(1)'], ['backdropFilter', 'blur(2px)'], ['willChange', 'filter']])(
    'seats at the viewport origin when only the root element has %s %s',
    (prop, value) => {
      const from = mount('<i id="from"></i>');
      const root = document.documentElement;
      root.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: -300 });
      const real = window.getComputedStyle.bind(window);
      vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => {
        const cs = real(el);
        return el === root ? ({ ...cs, [prop]: value } as CSSStyleDeclaration) : cs;
      });
      try {
        expect(fixedSeat(from)).toMatchObject({ left: 0, top: 0 });
      } finally {
        delete (root as Partial<HTMLElement>).getBoundingClientRect;
      }
    },
  );

  it("seats in the element's own document, and leaves out the scroll of that document's root", () => {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.body.innerHTML = '<i id="from"></i>';
    const root = doc.documentElement;
    root.style.transform = 'translate(1px, 0)';
    root.getBoundingClientRect = () => DOMRect.fromRect({ x: 5, y: -30 });
    Object.defineProperty(root, 'scrollTop', { value: 30 });
    expect(fixedSeat(doc.getElementById('from'))).toEqual({ host: doc.body, left: 5, top: -30, scale: { x: 1, y: 1 } });
  });
});
