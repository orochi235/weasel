import { describe, expect, it } from 'vitest';
import { isPaint } from './isPaint';

describe('isPaint', () => {
  const ramp = (extra: object = {}, stop: object = {}) => ({
    kind: 'conic-gradient', center: { x: 0, y: 0 }, angle: 0, stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: 'var(--b)', ...stop }], ...extra,
  });

  it('takes a gradient with the space, hue, and easings a blend can run in', () => {
    expect(isPaint(ramp())).toBe(true);
    for (const interpolate of ['rgb', 'srgb-linear', 'hsl', 'oklab', 'oklch']) expect(isPaint(ramp({ interpolate, hue: 'longer' }))).toBe(true);
    for (const ease of ['ease-in', { steps: 3 }, { bezier: [0, 0, 1, 1] }, { linear: [0, 1] }]) expect(isPaint(ramp({}, { ease }))).toBe(true);
  });

  it('takes a transform of four finite numbers alone', () => {
    expect(isPaint(ramp({ transform: [2, 0, 0.5, 1] }))).toBe(true);
    for (const transform of [[1, 0, 0], [1, 0, 0, NaN], null, 'scale(2)']) expect(isPaint(ramp({ transform }))).toBe(false);
  });

  it('takes one naming a space there is none of, which draws through OKLab', () => {
    for (const interpolate of ['srgb', 'toString', 'lab']) expect(isPaint(ramp({ interpolate }))).toBe(true);
  });

  it('refuses one naming a hue direction or an easing there is none of', () => {
    for (const extra of [{ hue: 'widest' }, { interpolate: 'hsl', hue: null }]) expect(isPaint(ramp(extra))).toBe(false);
    for (const ease of ['bouncy', null, 3, {}, { steps: 0 }, (u: number) => u]) expect(isPaint(ramp({}, { ease }))).toBe(false);
  });
});

it('checks optional built-in paint fields read from storage', () => {
  const tile = { kind: 'chunks', color: 'red' };
  for (const extra of [
    { opacity: '50%' }, { units: 'viewport' }, { origin: { x: 0 } }, { transform: [1, 0, 0] },
    { transform: [1, 0, 0, Infinity] }, { size: '8' }, { bg: 0 }, { density: 'lots' }, { chunkSize: 'small' }, { seed: 'seed' },
  ]) expect(isPaint({ ...tile, ...extra })).toBe(false);
  expect(isPaint({ color: 'red', opacity: '50%' })).toBe(false);
  expect(isPaint({ kind: 'hatch', color: 'red', lineWidth: '1' })).toBe(false);
  expect(isPaint({ kind: 'crosshatch', color: 'red', lineWidth: '1' })).toBe(false);
  expect(isPaint({ kind: 'dots', color: 'red', radius: '1' })).toBe(false);
  expect(isPaint({ kind: 'image', src: 'tile.png', width: '8' })).toBe(false);
  expect(isPaint({ kind: 'texture', texture: { id: 'tile' }, height: Infinity })).toBe(false);
  expect(isPaint({ ...tile, size: Infinity, transform: [1, 0, 0, 1], opacity: undefined })).toBe(true);
  expect(isPaint({ kind: 'custom', opacity: 'custom', transform: [] })).toBe(true);
});
