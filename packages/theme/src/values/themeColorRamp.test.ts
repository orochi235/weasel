import { colorSampler, parseColor, sampleColorRamp } from '@weasel-js/paint';
import { describe, expect, it } from 'vitest';
import { resolveTheme } from '../model/resolveTheme';
import { weaselTheme } from '../model/theme';
import { colorAt, rampSteps } from './colorList';
import { themeColorRamp } from './themeColorRamp';

const contexts = (['dark', 'light'] as const).map((mode) => ({ theme: weaselTheme, resolved: resolveTheme(weaselTheme, { mode }) }));

describe('themeColorRamp', () => {
  it('has one color for each step of the ramp, blended through OKLCH', () => {
    const ramp = themeColorRamp('swatch');
    expect(ramp.stops).toHaveLength(rampSteps(weaselTheme, 'swatch').length);
    expect(ramp.interpolate).toBe('oklch');
  });

  it('is a ramp that can be sampled, whichever of the built-in ramps and modes it reads', () => {
    for (const ctx of contexts) for (const name of Object.keys(weaselTheme.ramps ?? {})) {
      const ramp = themeColorRamp(name, ctx), at = colorSampler(ramp), last = rampSteps(weaselTheme, name).length - 1;
      expect(at(0)).toEqual(parseColor(colorAt({ ramp: name }, 0, ctx)));
      expect(at(1)).toEqual(parseColor(colorAt({ ramp: name }, last, ctx)));
    }
  });

  it('runs through the steps in order, evenly', () => {
    const steps = rampSteps(weaselTheme, 'gray');
    const ramp = themeColorRamp('gray');
    steps.forEach((_, i) => expect(sampleColorRamp(ramp, i / (steps.length - 1))).toBe(colorAt({ ramp: 'gray' }, i)));
  });

  it('follows the mode its context is resolved for', () => {
    const [dark, light] = contexts.map((ctx) => themeColorRamp('accent', ctx));
    expect(dark!.stops).not.toEqual(light!.stops);
  });

  it('throws on a ramp the theme does not have', () => {
    expect(() => themeColorRamp('nope')).toThrow(/no ramp "nope"/);
  });
});
