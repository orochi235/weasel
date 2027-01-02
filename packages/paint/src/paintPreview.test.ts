import { describe, it, expect } from 'vitest';
import { cssUnescape } from '@weasel-js/registry';
import { solid } from './paintDefaults';
import { paintChipColor, paintPreviewCss, sampledCssStops } from './paintPreview';
import type { GradStop, Paint } from './paint';
import { BLENDS, brightStops, FAR_PLACES, HARD_PAIRS, HUGE_EASES, maxDiff, NAMED_EASES, ROUGH_EASES, worstApart } from './pbt.fixture';
import { colorSampler, sampleColorRamp } from './ramp';
import { isPolar } from './colorSpaces';

const STOPS = [
  { offset: 0, color: '#ff0000ff' },
  { offset: 1, color: '#0000ffff' },
];

describe('paintPreviewCss', () => {
  it('gives a solid paint its own color', () => {
    expect(paintPreviewCss({ kind: 'solid', color: '#abcdef' })).toBe('#abcdef');
    expect(paintPreviewCss({ color: '#abcdef' })).toBe('#abcdef');
  });

  it('shows a paint at its opacity', () => {
    expect(paintPreviewCss({ color: '#ff0000', opacity: 0.5 })).toBe('color-mix(in srgb, #ff0000 50%, transparent)');
    const css = paintPreviewCss({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: STOPS, units: 'bounds', opacity: 0.25,
    });
    expect(css).toMatch(/^linear-gradient\(90\.0deg, color-mix\(in srgb, #ff0000 25%, transparent\) 0%, /);
  });

  it('has nothing to show for absence or for a pattern', () => {
    expect(paintPreviewCss(null)).toBeUndefined();
    expect(paintPreviewCss(undefined)).toBeUndefined();
    expect(paintPreviewCss({
      kind: 'checker', size: 8, color: '#000',
    } as unknown as Paint)).toBeUndefined();
  });

  it('has nothing to show for a gradient with a stop color it cannot read', () => {
    for (const color of ['rgb(from red r g b)', 'currentColor']) {
      expect(paintPreviewCss({
        kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
        stops: [STOPS[0], { offset: 1, color }], units: 'bounds',
      })).toBeUndefined();
    }
  });

  it('shows an image pattern\'s picture whole', () => {
    expect(paintPreviewCss({ kind: 'image', src: 'data:image/png;base64,AAAA' }))
      .toBe('url("data:image/png;base64,AAAA") center / contain no-repeat');
  });

  it('asks CSS for the very URI the image paint holds, whatever it carries', () => {
    const src = 'data:image/svg+xml,<svg\txmlns="http://www.w3.org/2000/svg"\nclass=\'a\\b\'/>';
    const css = paintPreviewCss({ kind: 'image', src })!;
    const quoted = /^url\("((?:[^"\\]|\\[^])*)"\)/.exec(css)!;
    expect(cssUnescape(quoted[1]!)).toBe(src);
  });

  it('reads a left-to-right gradient as CSS 90deg', () => {
    const css = paintPreviewCss({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: STOPS, units: 'bounds',
    });
    expect(css).toMatch(/^linear-gradient\(90\.0deg, /);
  });

  it('reads a top-to-bottom gradient as CSS 180deg', () => {
    const css = paintPreviewCss({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 0, y: 1 },
      stops: STOPS, units: 'bounds',
    });
    expect(css).toMatch(/^linear-gradient\(180\.0deg, /);
  });

  it('puts a radial gradient center where the paint has it', () => {
    const css = paintPreviewCss({
      kind: 'radial-gradient', center: { x: 0.25, y: 0.75 }, radius: 0.5,
      stops: STOPS, units: 'bounds',
    });
    expect(css).toMatch(/^radial-gradient\(circle at 25\.0% 75\.0%, /);
  });

  it('centers a radial or conic gradient measured outside the chip', () => {
    for (const units of [undefined, 'screen', 'world', 'local'] as const) {
      expect(paintPreviewCss({ kind: 'radial-gradient', center: { x: 200, y: 150 }, radius: 100, stops: STOPS, units }))
        .toMatch(/^radial-gradient\(circle at 50% 50%, /);
      expect(paintPreviewCss({ kind: 'conic-gradient', center: { x: 200, y: 150 }, angle: 0, stops: STOPS, units }))
        .toMatch(/^conic-gradient\(from 90\.0deg at 50% 50%, /);
    }
  });

  it('turns a conic gradient a quarter, since CSS starts at the top', () => {
    const css = paintPreviewCss({
      kind: 'conic-gradient', center: { x: 0.5, y: 0.5 }, angle: 0,
      stops: STOPS, units: 'bounds',
    });
    expect(css).toMatch(/^conic-gradient\(from 90\.0deg at 50\.0% 50\.0%, /);
  });

  it('bakes in the hue direction and the easings, a step kept hard', () => {
    const preview = (extra: object, stop: object = {}) => paintPreviewCss({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds', interpolate: 'hsl', stops: [STOPS[0], { ...STOPS[1], ...stop }], ...extra,
    } as Paint)!;
    expect(preview({})).toContain('#ff00ff 50%');
    expect(preview({ hue: 'longer' })).toContain('#00ff00 50%');
    expect(preview({ interpolate: 'rgb' }, { ease: { steps: 5 } })).toMatch(/#ff0000 20%, #cc0033 20%/);
  });

  it('keeps a step hard at either end of the strip', () => {
    const preview = (ease: GradStop['ease']) => paintPreviewCss({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds',
      stops: [{ offset: 0, color: '#000000' }, { offset: 1, color: '#ffffff', ease }],
    })!;
    expect(preview({ steps: 2 })).toMatch(/^linear-gradient\(90\.0deg, #000000 0%, .*, #808080 95\.8333333333%, #808080 100%, #ffffff 100%\)$/);
    expect(preview({ steps: 2, jump: 'start' })).toMatch(/^linear-gradient\(90\.0deg, #000000 0%, #808080 0%, #808080 4\.16666666667%, .*, #ffffff 100%\)$/);
  });

  it('follows an easing with more corners than it takes even samples', () => {
    const at = (css: string, place: string) => new RegExp(`#(\\w\\w)\\w{4} ${place}%`).exec(css)?.[1];
    const css = paintPreviewCss({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds',
      stops: [{ offset: 0, color: '#000000' }, { offset: 1, color: '#ffffff', ease: { linear: Array.from({ length: 51 }, (_, i) => i % 2) } }],
    })!;
    expect([at(css, '2'), at(css, '4'), at(css, '6'), at(css, '98')]).toEqual(['ff', '00', 'ff', 'ff']);
  });

  it('places its stops finely enough for an easing that turns 126 times', () => {
    const stops = [{ offset: 0, color: '#000000' }, { offset: 1, color: '#ffffff', ease: { linear: Array.from({ length: 128 }, (_, i) => i % 2) } }];
    const css = paintPreviewCss({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds', stops })!;
    const drawn = [...css.matchAll(/(#\w{6}) ([\d.e-]+)%/g)].map(([, color, place]) => ({ offset: Number(place) / 100, color: color! }));
    const [want, got] = [colorSampler({ stops }), colorSampler({ stops: drawn })];
    for (let i = 0; i <= 2000; i++) expect(maxDiff(got(i / 2000), want(i / 2000)), `at ${i / 2000}`).toBeLessThan(1 / 255);
  });

  const drawn = (stops: readonly unknown[], fields: object = {}): GradStop[] => {
    const css = paintPreviewCss({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds', stops, ...fields } as Paint)!;
    return [...css.matchAll(/(#[0-9a-f]{6,8}) ([\d.e-]+)%/g)].map(([, color, place]) => ({ offset: Number(place) / 100, color: color! }));
  };

  it('follows every easing, space, and hue direction to within 2 of 255 levels', () => {
    const over: string[] = [];
    for (const [a, b] of HARD_PAIRS) for (const blend of BLENDS) for (const ease of [undefined, ...NAMED_EASES, ...ROUGH_EASES]) {
      const ramp = { ...blend, stops: [{ offset: 0, color: a }, { offset: 0.5, color: b, ease }, { offset: 0.52, color: a, ease }] };
      const stops = drawn(ramp.stops, blend);
      const worst = worstApart(colorSampler({ stops }), colorSampler(ramp), stops.map((s) => s.offset), 300);
      if (worst > 2) over.push(`${worst.toFixed(2)} ${a} ${b} ${blend.interpolate} ${blend.hue} ${JSON.stringify(ease)}`);
    }
    expect(over).toEqual([]);
  }, 60_000);

  it.each([[16, 'oklch', 'longer'], [24, 'oklch', 'longer'], [40, 'oklch', 'longer'], [40, 'oklch', 'shorter'], [40, 'oklab', 'shorter'], [40, 'hsl', 'longer']] as const)('follows %i stops in %s, %s, to within 2 of 255 levels', (count, interpolate, hue) => {
    for (const seed of [1, 2, 3]) {
      const ramp = { interpolate, hue, stops: brightStops(count, seed) };
      const stops = drawn(ramp.stops, ramp);
      expect(worstApart(colorSampler({ stops }), colorSampler(ramp), stops.map((s) => s.offset), 2000)).toBeLessThanOrEqual(2);
    }
  });

  it('draws stops however far past its ends, in as many stops as any', () => {
    for (const [from, to] of FAR_PLACES) for (const ease of [undefined, 'ease-in', { steps: 3 }] as const) {
      const ramp = { interpolate: 'oklab' as const, stops: [{ offset: from, color: '#ff0000' }, { offset: to, color: '#0000ff', ease }] };
      const stops = drawn(ramp.stops, ramp);
      expect(stops.length).toBeLessThan(200);
      expect(worstApart(colorSampler({ stops }), colorSampler(ramp))).toBeLessThanOrEqual(2);
    }
  });

  it('draws an easing with the largest numbers there are', () => {
    for (const ease of HUGE_EASES) for (const blend of BLENDS) {
      const stops = drawn([STOPS[0], { ...STOPS[1], ease }], blend);
      expect(stops.length).toBeGreaterThan(20);
      // An easing thousands of times past a color turns a hue thousands of times around, which no list of stops can show.
      if (!isPolar(blend.interpolate)) expect(worstApart(colorSampler({ stops }), colorSampler({ ...blend, stops: [STOPS[0]!, { ...STOPS[1]!, ease }] }))).toBeLessThanOrEqual(2);
    }
  });

  it('shows an easing held in a typed array, a Set, or with a jump there is none of, as the one it draws', () => {
    const eased = (ease: unknown) => drawn([STOPS[0], { ...STOPS[1], ease }]);
    expect(eased({ linear: new Float32Array([0, 0.25, 1]) })).toEqual(eased({ linear: [0, 0.25, 1] }));
    expect(eased({ linear: new Set([0, 0.2, 1]) })).toEqual(eased({ linear: [0, 0.2, 1] }));
    expect(eased({ linear: [0, new Set([0.2, 0.5]), 1] })).toEqual(eased({ linear: [0, [0.2, 0.5], 1] }));
    expect(eased({ steps: 2, jump: 2n })).toEqual(eased({ steps: 2 }));
  });

  it('bakes the blend space into the stops rather than leaving it to CSS', () => {
    const rgb = paintPreviewCss({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: STOPS, units: 'bounds',
    })!;
    const lch = paintPreviewCss({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: STOPS, units: 'bounds', interpolate: 'oklch',
    })!;
    expect(lch).not.toBe(rgb);
    // Both ends agree; the middle is where the spaces part.
    for (const css of [lch, rgb]) {
      expect(css).toContain('#ff0000 0%');
      expect(css).toContain('#0000ff 100%');
    }
    expect(lch).toContain(' 50%');
  });
});

describe('a gradient preview\'s hard transitions', () => {
  it('places both colors of a break at its offset', () => {
    const css = paintPreviewCss({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds',
      stops: [
        { offset: 0, color: '#ff0000ff' }, { offset: 0.5, color: '#ff0000ff' },
        { offset: 0.5, color: '#0000ffff' }, { offset: 1, color: '#0000ffff' },
      ],
    });
    expect(css).toMatch(/#ff0000\w* 50%, #0000ff\w* 50%/);
  });

  it('keeps a hard stop at either end of the ramp hard', () => {
    const at = (stops: GradStop[]) => paintPreviewCss({ kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds', stops })!;
    const [r, b] = ['#ff0000ff', '#0000ffff'];
    expect(at([{ offset: 0, color: r }, { offset: 1, color: r }, { offset: 1, color: b }])).toMatch(/#ff0000 100%, #0000ff 100%\)$/);
    // At 0 the later of two stops wins, so the blue listed first pads only what lies before the strip.
    const start = at([{ offset: 0, color: b }, { offset: 0, color: r }, { offset: 1, color: r }]);
    expect(start).toMatch(/\(90\.0deg, #ff0000 0%/);
    expect(start).not.toContain('#0000ff');
  });

  it('keeps a stripe narrower than a tenth of a percent apart at its two edges', () => {
    const css = paintPreviewCss({
      kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, units: 'bounds',
      stops: [
        { offset: 0, color: '#000000ff' }, { offset: 0.5001, color: '#000000ff' }, { offset: 0.5001, color: '#ffffffff' },
        { offset: 0.5004, color: '#ffffffff' }, { offset: 0.5004, color: '#000000ff' }, { offset: 1, color: '#000000ff' },
      ],
    })!;
    expect(css).toContain('#000000 50.01%, #ffffff 50.01%');
    expect(css).toContain('#ffffff 50.04%, #000000 50.04%');
  });
});

describe('sampledCssStops', () => {
  const pos = (t: number) => `${t}`;
  const jump = (t: number) => (t < 0.3 ? 'red' : 'blue');

  it('reads a break from both sides, so a jump between samples stays a hard edge', () => {
    expect(sampledCssStops(jump, 2, pos, [0.3])).toBe('red 0, red 0.3, blue 0.3, blue 0.5, blue 1');
  });

  it('keeps a jump at either end, and reads no place outside the ramp', () => {
    const ends = (t: number) => (t < 0 || t > 1 ? 'outside' : t === 0 ? 'red' : t === 1 ? 'blue' : 'gray');
    expect(sampledCssStops(ends, 2, pos, [0, 1])).toBe('red 0, gray 0, gray 0.5, gray 1, blue 1');
  });

  it('places one stop at a break the ramp is smooth through, and none for a break at an end', () => {
    expect(sampledCssStops(() => 'gray', 2, pos, [0, 0.25, 0.5, 1])).toBe('gray 0, gray 0.25, gray 0.5, gray 1');
  });
});

describe('paintChipColor', () => {
  it('gives a solid paint its own color', () => {
    expect(paintChipColor(solid('#123456'))).toBe('#123456');
  });

  it('samples a gradient in its own blend space, as the canvas draws it', () => {
    const stops = [{ offset: 0, color: '#0000ff' }, { offset: 1, color: '#ffff00' }];
    const ramp = (interpolate?: 'oklch') => ({
      kind: 'linear-gradient' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops, ...(interpolate ? { interpolate } : {}),
    });
    expect(paintChipColor(ramp('oklch'))).toBe(sampleColorRamp(ramp('oklch'), 0.5));
    expect(paintChipColor(ramp('oklch'))).not.toBe(paintChipColor(ramp()));
  });

  it('samples a chip the way its hue goes', () => {
    const paint: Paint = { kind: 'radial-gradient', center: { x: 0, y: 0 }, radius: 1, stops: STOPS, interpolate: 'hsl', hue: 'longer' };
    expect(paintChipColor(paint)).toBe('#00ff00');
  });

  it('fades the chip by the paint\'s opacity', () => {
    expect(paintChipColor({ ...solid('#123456'), opacity: 0.5 })).toBe('color-mix(in srgb, #123456 50%, transparent)');
  });

  it('has no color for an image', () => {
    expect(paintChipColor({ kind: 'image', src: 'a.png' } as Paint)).toBeUndefined();
  });

  it('has no color, rather than throwing, for a gradient with a stop it cannot read', () => {
    const paint: Paint = { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 0 }, stops: [STOPS[0]!, { offset: 1, color: 'var(--accent)' }] };
    expect(paintChipColor(paint)).toBeUndefined();
  });
});
