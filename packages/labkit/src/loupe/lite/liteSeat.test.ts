import { afterEach, describe, expect, it } from 'vitest';
import { liteSeatOf } from './liteSeat';

afterEach(() => document.body.replaceChildren());

/** A lens host in a themed box, inside a plain `outer` one. */
function page(outerStyle: string, themedStyle: string) {
  const outer = document.body.appendChild(document.createElement('div'));
  const themed = outer.appendChild(document.createElement('div'));
  const host = themed.appendChild(document.createElement('div'));
  outer.setAttribute('style', outerStyle);
  themed.setAttribute('style', themedStyle);
  themed.setAttribute('data-wzl-theme', 'dusk');
  themed.setAttribute('data-wzl-mode', 'dark');
  return { outer, themed, host };
}

const DUSK = { theme: 'dusk', mode: 'dark' };

describe('liteSeatOf', () => {
  it.each([
    ['paint containment around the themed host', 'contain: paint', ''],
    ['content-visibility around it', 'content-visibility: auto', ''],
    ['overflow on the block that contains it', 'overflow: hidden; transform: scale(1)', ''],
    ['overflow outside a themed host that contains it', 'overflow: hidden', 'transform: scale(1)'],
  ])('seats the lens past %s, carrying the theme', (_, outer, themed) => {
    const { host } = page(outer, themed);
    const seat = liteSeatOf(host);
    expect(seat.host).toBe(document.body);
    expect(seat.theme).toEqual(DUSK);
  });

  it.each([
    ['the themed host', '', 'overflow: hidden'],
    ['an ancestor', 'overflow: hidden', ''],
  ])('stays in the themed host under overflow on %s, which clips no fixed box', (_, outer, own) => {
    const { host, themed } = page(outer, own);
    const seat = liteSeatOf(host);
    expect(seat.host).toBe(themed);
    expect(seat.theme).toBeNull();
  });

  it('finds the unclipped themed host outside a shadow root, carrying the inner theme', () => {
    const { host, themed } = page('', '');
    const root = host.attachShadow({ mode: 'open' });
    const inner = root.appendChild(document.createElement('div'));
    inner.setAttribute('data-wzl-mode', 'light');
    inner.setAttribute('style', 'contain: paint');
    const lensHost = inner.appendChild(document.createElement('div'));
    const seat = liteSeatOf(lensHost);
    expect(seat.host).toBe(themed);
    expect(seat.theme).toEqual({ theme: 'dusk', mode: 'light' });
  });
});
