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

  it('refuses one naming a space, a hue direction, or an easing there is none of', () => {
    for (const extra of [{ interpolate: 'srgb' }, { interpolate: 'toString' }, { hue: 'widest' }]) expect(isPaint(ramp(extra))).toBe(false);
    for (const ease of ['bouncy', null, 3, {}, { steps: 0 }, (u: number) => u]) expect(isPaint(ramp({}, { ease }))).toBe(false);
  });
});
