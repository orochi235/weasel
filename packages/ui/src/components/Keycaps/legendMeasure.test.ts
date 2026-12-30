import { expect, it } from 'vitest';
import { measureLegend, readRoom } from './legendMeasure';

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
  const probe = document.createElement('span');
  probe.dataset.legend = '⌘';
  expect(measureLegend(kbd, [probe], { wrap: false, minScale: 0.6, isIcon: () => true })?.scale).toBeCloseTo(1.5);
  kbd.remove();
});

it('fits an arrow at full size in a standard key, whose client height already leaves out its borders', () => {
  const kbd = document.createElement('kbd');
  kbd.style.fontSize = '13px';
  kbd.style.setProperty('--key-legend-icon-scale', '1.25');
  Object.defineProperties(kbd, { clientWidth: { value: 20 }, clientHeight: { value: 19 } });
  document.body.append(kbd);
  expect(readRoom(kbd)!.height).toBeGreaterThanOrEqual(readRoom(kbd)!.iconSide);
  kbd.remove();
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
