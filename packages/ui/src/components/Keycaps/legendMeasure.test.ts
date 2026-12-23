import { expect, it } from 'vitest';
import { fitForm, readRoom } from './legendMeasure';

const room = { size: 10, lineHeight: 1, width: 10, height: 20, iconScale: 1.25 };
const charWidth = (line: string) => line.length * 6;

it('fits a symbol drawn as an icon by the icon\'s size, not its character\'s', () => {
  expect(fitForm('⊞', true, room, charWidth).scale).toBeCloseTo(0.8);
  expect(fitForm('W', false, room, charWidth).scale).toBeCloseTo(10 / 6);
});

it('reads a key with no box, as one hidden by display: none, as unmeasurable', () => {
  const kbd = document.createElement('kbd');
  kbd.style.fontSize = '12px';
  document.body.append(kbd);
  expect(kbd.clientWidth).toBe(0);
  expect(readRoom(kbd)).toBeNull();
  kbd.remove();
});

it('sizes an icon legend by the icon scale its key\'s stylesheet draws it at', () => {
  const kbd = document.createElement('kbd');
  kbd.style.fontSize = '10px';
  kbd.style.setProperty('--key-legend-icon-scale', '2');
  Object.defineProperties(kbd, { clientWidth: { value: 30 }, clientHeight: { value: 44 } });
  document.body.append(kbd);
  const read = readRoom(kbd)!;
  expect(read.iconScale).toBe(2);
  expect(fitForm('⌘', true, read, charWidth).scale).toBeCloseTo(1.5);
  kbd.remove();
});

it('fits an arrow at full size in a standard key, whose client height already leaves out its borders', () => {
  const kbd = document.createElement('kbd');
  kbd.style.fontSize = '13px';
  kbd.style.setProperty('--key-legend-icon-scale', '1.25');
  Object.defineProperties(kbd, { clientWidth: { value: 20 }, clientHeight: { value: 19 } });
  document.body.append(kbd);
  expect(fitForm('→', true, readRoom(kbd)!, charWidth).scale).toBeGreaterThanOrEqual(1);
  kbd.remove();
});

it('keeps letter spacing at its own size as the type shrinks, so the fitted legend still fits', () => {
  const spaced = { size: 10, lineHeight: 1, iconScale: 1, width: 20, height: 20, tracking: 2 };
  const fit = fitForm('AB', false, spaced, (line) => line.length * 10);
  expect(fit.scale).toBeCloseTo(0.8);
  expect(fit.scale * 20 + 2 * 2).toBeLessThanOrEqual(20 + 1e-9);
});

it('reads a key whose padding uses up its box as one with no room, not as unmeasurable', () => {
  const kbd = document.createElement('kbd');
  kbd.style.fontSize = '10px';
  kbd.style.padding = '0 8px';
  Object.defineProperties(kbd, { clientWidth: { value: 14 }, clientHeight: { value: 19 } });
  document.body.append(kbd);
  expect(readRoom(kbd)?.width).toBe(0);
  kbd.remove();
});

it('spaces a letter and its combining mark once, as the precomposed letter', () => {
  const spaced = { ...room, tracking: 2 };
  const scale = (label: string) => fitForm(label, false, spaced, () => 10).scale;
  expect(scale('e\u0301')).toBe(scale('\u00e9'));
});
