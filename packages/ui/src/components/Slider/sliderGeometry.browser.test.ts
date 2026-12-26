import { afterEach, expect, test } from 'vitest';
import { lineShape, trackRun } from '@weasel-js/geom';
import { curvedGeometry } from '@weasel-js/ui/testing/geometry';
import s from './Slider.module.css';

const SVG = 'http://www.w3.org/2000/svg';
afterEach(() => document.body.replaceChildren());

/** What a curved band measures when its track height is `height`, with a stop tick drawn on it where `ticked`. With
 *  `own`, the height is the `trackHeight` prop's, under a caller's `--rp-track-height` of 99px. */
function measured(height?: string, tickLength?: string, { own = false, ticked = false } = {}) {
  const root = document.createElement('div');
  root.className = `${s.root} ${s.curved}`;
  if (own) root.style.setProperty('--rp-track-height', '99px');
  if (height) root.style.setProperty(own ? '--_rp-track-height' : '--rp-track-height', height);
  if (tickLength) root.style.setProperty('--rp-tick-length', tickLength);
  const svg = document.createElementNS(SVG, 'svg');
  const face = document.createElementNS(SVG, 'path');
  face.setAttribute('class', s.bandFace!);
  svg.append(face);
  root.append(svg);
  if (ticked) {
    const ticks = document.createElement('div');
    ticks.className = s.ticks!;
    ticks.setAttribute('data-slider-ticks', '');
    const tick = document.createElement('span');
    tick.className = s.tick!;
    tick.setAttribute('data-slider-tick', '');
    ticks.append(tick);
    root.append(ticks);
  }
  document.body.append(root);
  const geo = curvedGeometry(trackRun(lineShape({ x: 0, y: 0 }, { x: 200, y: 0 })), () => face);
  return geo.measure(50, 0)!;
}

const thickness = (height?: string, tickLength?: string) => measured(height, tickLength).thickness;

test('a curved band reads its track height in any unit', () => {
  expect(thickness('20px')).toBe(20);
  expect(thickness('2rem')).toBe(32);
  expect(thickness('calc(10px + 1rem)')).toBe(26);
});

test('a curved band 1px thick or thinner, given in rem, reads as that thickness', () => {
  expect(thickness('0.0625rem')).toBe(1);
  expect(thickness('0.03125rem')).toBe(0.5);
});

test('with no track height a curved band is half its tick length', () => {
  expect(thickness()).toBe(7);
  expect(thickness(undefined, '20px')).toBe(10);
});

test("the trackHeight prop's height is read ahead of a caller's --rp-track-height, in any unit", () => {
  expect(measured('20px', undefined, { own: true }).thickness).toBe(20);
  expect(measured('2rem', undefined, { own: true }).thickness).toBe(32);
});

test('a drop clears a stop tick of any unit at its drawn length', () => {
  document.documentElement.style.fontSize = '16px';
  expect(measured('7px', '3rem', { ticked: true }).reach).toBe(48);
  expect(measured('7px', 'calc(1rem + 2px)', { ticked: true }).reach).toBe(18);
  expect(measured('7px', '48px', { ticked: true }).reach).toBe(48);
  document.documentElement.style.fontSize = '';
});
