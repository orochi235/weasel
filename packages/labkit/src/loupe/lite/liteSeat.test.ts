import { afterEach, describe, expect, it, vi } from 'vitest';
import { liteSeatOf, showInTopLayer } from './liteSeat';

afterEach(() => {
  document.body.replaceChildren();
  Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
});

const giveTopLayer = (showPopover: () => void = () => {}) =>
  Object.defineProperty(HTMLElement.prototype, 'showPopover', {
    configurable: true,
    value: showPopover,
  });

/** A lens host of kind `tag` in a themed box. */
function page(tag = 'div') {
  const themed = document.body.appendChild(document.createElement('div'));
  themed.setAttribute('data-wzl-theme', 'dusk');
  themed.setAttribute('data-wzl-density', 'compact');
  return { themed, host: themed.appendChild(document.createElement(tag)) };
}

describe('liteSeatOf', () => {
  it('seats the lens in its themed host whatever clips there, in the top layer', () => {
    giveTopLayer();
    const { themed, host } = page();
    themed.setAttribute('style', 'contain: paint; clip-path: circle(); transform: scale(2)');
    const seat = liteSeatOf(host);
    expect(seat.host).toBe(themed);
    expect(seat.topLayer).toBe(true);
    expect(seat.toLocal(30, 40)).toEqual({ x: 30, y: 40 });
    expect(seat.carried.size).toBe(0);
  });

  it('counts the zoom its host is drawn at, which still scales the top layer', () => {
    giveTopLayer();
    const { themed, host } = page();
    Object.defineProperty(themed, 'currentCSSZoom', { value: 2 });
    const seat = liteSeatOf(host);
    expect(seat.scale).toEqual({ x: 2, y: 2 });
    expect(seat.toLocal(30, 40)).toEqual({ x: 15, y: 20 });
  });

  it('reads effective zoom from ancestors when currentCSSZoom is unavailable', () => {
    giveTopLayer();
    const { themed, host } = page();
    Object.defineProperty(themed, 'currentCSSZoom', { value: undefined });
    themed.style.setProperty('zoom', '2');
    expect(liteSeatOf(host).toLocal(30, 40)).toEqual({ x: 15, y: 20 });
  });

  it.each([
    ['open', '', false],
    ['open', '<slot name="named"></slot>', false],
    ['open', '<slot></slot>', true],
    ['closed', '', false],
  ] as const)('checks the default slot of a %s shadow portal host (%s)', (mode, html, stays) => {
    const { themed, host } = page();
    host.setAttribute('data-wzl-portal-host', '');
    host.setAttribute('data-wzl-density', 'roomy');
    const root = host.attachShadow({ mode });
    root.innerHTML = html;
    const canvas = root.appendChild(document.createElement('canvas'));
    const seat = liteSeatOf(canvas);
    expect(seat.host).toBe(stays ? host : themed);
    expect(seat.carried.get('data-wzl-density')).toBe(stays ? undefined : 'roomy');
  });

  it('fixes the lens in the same host with no top layer, or once that refused it', () => {
    const { themed, host } = page();
    expect(liteSeatOf(host)).toMatchObject({ host: themed, topLayer: false });
    giveTopLayer();
    expect(liteSeatOf(host, true)).toMatchObject({ host: themed, topLayer: false });
  });

  it('seats the lens outside a themed canvas, carrying every axis the canvas names', () => {
    const { themed, host } = page('canvas');
    host.setAttribute('data-wzl-portal-host', '');
    host.setAttribute('data-wzl-mode', 'light');
    host.setAttribute('data-wzl-density', 'roomy');
    const seat = liteSeatOf(host);
    expect(seat.host).toBe(themed);
    expect(Object.fromEntries(seat.carried)).toEqual({
      'data-wzl-mode': 'light',
      'data-wzl-density': 'roomy',
    });
  });
});

describe('showInTopLayer', () => {
  it.each([
    [
      'throws',
      () => {
        throw new DOMException('disconnected', 'InvalidStateError');
      },
    ],
    ['does nothing, as when the page cancels it', () => {}],
  ])('leaves the lens an ordinary element when the browser %s', (_, show) => {
    giveTopLayer(show);
    const el = document.body.appendChild(document.createElement('div'));
    vi.spyOn(el, 'matches').mockReturnValue(false);
    expect(showInTopLayer(el)).toBe(false);
    expect(el.hasAttribute('popover')).toBe(false);
  });
});
