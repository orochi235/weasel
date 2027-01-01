import { describe, expect, it } from 'vitest';
import { GLYPHS } from './glyphs';
import { bakeCursor } from './bake';
import type { CursorGlyph } from './types';

const PENCIL: CursorGlyph = {
  box: 24,
  hotspot: [5, 19],
  paths: [
    { role: 'ink', d: 'M 5 19 L 7.5 16.5 L 16 8 L 19 11 L 10.5 19.5 L 8 19 Z' },
    { role: 'detail', d: 'M 15 10 L 17 12', width: 1.2 },
  ],
};

describe('bakeCursor', () => {
  it('scales the hotspot from glyph units to integer CSS px', () => {
    // box 24, hotspot (5,19), size 24 -> unchanged.
    expect(bakeCursor(PENCIL, { size: 24 })).toContain('") 5 19,');
    // Same glyph at 48 -> doubled.
    expect(bakeCursor(PENCIL, { size: 48 })).toContain('") 10 38,');
  });

  it('rounds a fractional hotspot rather than emitting a decimal', () => {
    // 5/24*30 = 6.25 -> 6;  19/24*30 = 23.75 -> 24.
    expect(bakeCursor(PENCIL, { size: 30 })).toContain('") 6 24,');
  });

  it('pads the image so a hotspot on its far edge names a pixel inside it, where the glyph puts it', () => {
    const corner: CursorGlyph = { ...PENCIL, hotspot: [24, 24] };
    // Pixels run 0 to the width less one, so a hotspot at 24 in a 24 px box needs a pixel of padding.
    expect(decodeURIComponent(bakeCursor(corner, { size: 24 }))).toContain('width="26"');
    expect(bakeCursor(corner, { size: 24 })).toContain('") 25 25,');
    expect(bakeCursor(corner, { size: 1 })).toContain('") 2 2,');
    expect(bakeCursor(corner, { size: 24.5 })).toContain('") 26 26,');
  });

  it.each([
    // An exact half is as near the last pixel as the one past it.
    [24, 23.75, 26, 25], [24, 23.5, 24, 23], [24.5, 23.9, 24.5, 24], [24.5, 24.4, 26.5, 26], [32, 23.75, 34, 33],
  ])('at %s px, keeps a hotspot at %s within half a pixel of its aim', (size, x, width, at) => {
    const css = bakeCursor({ ...PENCIL, hotspot: [x, 12] }, { size });
    expect(decodeURIComponent(css)).toContain(`width="${width}"`);
    expect(Number(/"\) (\d+) /.exec(css)![1])).toBe(at);
  });

  it('adds no pixel to a one-pixel image aimed at its center', () => {
    const css = bakeCursor({ ...PENCIL, hotspot: [12, 12] }, { size: 1 });
    expect(decodeURIComponent(css)).toContain('width="1"');
    expect(css).toContain('") 0 0,');
  });

  it('pads past the box by the hotspot, one more pixel than it overshoots', () => {
    const aim: CursorGlyph = { ...PENCIL, hotspot: [26, 12] };
    const css = bakeCursor(aim);
    expect(decodeURIComponent(css)).toContain('width="30" height="30" viewBox="-3 -3 30 30"');
    expect(css).toContain('") 29 15,');
  });

  it('pads for the halo of an upright custom glyph that reaches past its box', () => {
    const edge: CursorGlyph = { box: 24, hotspot: [12, 12], paths: [{ role: 'stroke', d: 'M 1 6 L 1 18', width: 2 }] };
    // The stroke and its halo reach 2.3 units each way, to x = -1.3: two pixels at 24.
    expect(decodeURIComponent(bakeCursor(edge))).toContain('width="28" height="28" viewBox="-2 -2 28 28"');
    expect(bakeCursor(edge)).toContain('") 14 14,');
  });

  it('bakes every built-in glyph that fits its box without padding', () => {
    for (const name of Object.keys(GLYPHS) as (keyof typeof GLYPHS)[]) {
      if (name === 'brush') continue;
      for (const size of [3, 7.5, 24, 64, 128]) {
        expect(decodeURIComponent(bakeCursor(GLYPHS[name], { size }))).toContain(`viewBox="0 0 24 24"`);
      }
    }
  });

  it('always ends in a keyword fallback', () => {
    // Without one, a rejected image leaves the element on `auto`, not on the
    // cursor the tool asked for.
    expect(bakeCursor(PENCIL, {})).toMatch(/, default$/);
    expect(bakeCursor(PENCIL, { fallback: 'crosshair' })).toMatch(/, crosshair$/);
  });

  it('escapes attribute values, so an accent fill holding quotes keeps the SVG well formed', () => {
    const swatch: CursorGlyph = { ...PENCIL, paths: [{ role: 'accent', d: 'M 5 5 L 9 5 L 9 9 Z', fill: 'url("#g") & <x>' }] };
    const svg = decodeURIComponent(bakeCursor(swatch).slice('url("data:image/svg+xml,'.length).split('") ')[0]!);
    expect(svg).toContain('fill="url(&quot;#g&quot;) &amp; &lt;x>"');
    expect(svg.match(/"/g)!.length % 2).toBe(0);
  });

  it('writes a form feed in a path or a fill as a space, which XML allows', () => {
    const glyph: CursorGlyph = {
      ...PENCIL,
      paths: [
        { role: 'stroke', d: 'M 6 6\fL 12 12 A 3\f3 0 0 1 15 15', width: 1 },
        { role: 'accent', d: 'M 5 5 L 9 5 L 9 9 Z', fill: 'rgb(1\f2 3)' },
      ],
    };
    const svg = decodeURIComponent(bakeCursor(glyph));
    expect(svg).not.toContain('\f');
    expect(svg).toContain('d="M 6 6 L 12 12 A 3 3 0 0 1 15 15"');
    expect(svg).toContain('fill="rgb(1 2 3)"');
  });

  it.each(['\x01', '\x0b', '\x1f', '\ud800', '\udc00x', '\ufffe', '\uffff'])(
    'refuses a fill holding %j, which XML forbids',
    (bad) => {
      const glyph: CursorGlyph = { ...PENCIL, paths: [{ role: 'accent', d: 'M 5 5 L 9 5 L 9 9 Z', fill: `red${bad}` }] };
      expect(() => bakeCursor(glyph)).toThrow(RangeError);
    },
  );

  it('takes a fill holding a paired surrogate, tabs and newlines', () => {
    const glyph: CursorGlyph = { ...PENCIL, paths: [{ role: 'accent', d: 'M 5 5 L 9 5 L 9 9 Z', fill: 'red\t\n\r\u{1F600}' }] };
    expect(() => bakeCursor(glyph)).not.toThrow();
  });

  it('falls back to default for a blank fallback, and refuses one that is not a cursor value', () => {
    expect(bakeCursor(PENCIL, { fallback: '' })).toMatch(/, default$/);
    expect(bakeCursor(PENCIL, { fallback: '  ' })).toMatch(/, default$/);
    expect(bakeCursor(PENCIL, { fallback: '\t\r\n\f' })).toMatch(/, default$/);
    // JavaScript's trim calls a nonbreaking space blank; CSS reads it as an identifier, which is no keyword.
    expect(() => bakeCursor(PENCIL, { fallback: '\u00a0' })).toThrow(RangeError);
    expect(() => bakeCursor(PENCIL, { fallback: '\u2003\ufeff' })).toThrow(RangeError);
    expect(() => bakeCursor(PENCIL, { fallback: 'pointer; color: red' })).toThrow(RangeError);
  });

  it('refuses a fallback that does not end a cursor value in a keyword, which the browser would drop', () => {
    for (const fallback of ['hand', 'url(a.png)', 'pointer, grab', 'pointer !important', '"x', 'inherit']) {
      expect(() => bakeCursor(PENCIL, { fallback })).toThrow(RangeError);
    }
    for (const fallback of ['Grab', ' nwse-resize ', 'url(a.png), pointer', 'url("a,b.cur") 4 5, url(c.png) , move']) {
      expect(bakeCursor(PENCIL, { fallback })).toMatch(new RegExp(`, ${fallback.replace(/[().*+?^$|[\]\\]/g, '\\$&')}$`));
    }
    expect(bakeCursor(PENCIL, { fallback: 'crosshair' })).toMatch(/, crosshair$/);
  });

  it('takes a fallback whose images are image-set(…) or whose hotspot is any CSS number', () => {
    for (const fallback of [
      'image-set("a.png" 1x, url(b.png) 2x) 4 4, auto',
      '-webkit-image-set(url("a.png") 1x type("image/png")), pointer',
      'url(a.png) 1e1 2, auto',
      'url(a.png) +4 -.5, auto',
      'url(a.png)4 4, auto',
      'url("a.png")+4-4, auto',
      'url(a\\(b\\ c.png) 1 2, auto',
    ]) {
      expect(bakeCursor(PENCIL, { fallback }).endsWith(`, ${fallback}`)).toBe(true);
    }
    expect(() => bakeCursor(PENCIL, { fallback: 'image-set("a.png" 1x), inherit' })).toThrow(RangeError);
    expect(() => bakeCursor(PENCIL, { fallback: 'image-set("a.png" 1x, auto' })).toThrow(RangeError);
    expect(() => bakeCursor(PENCIL, { fallback: 'url(a.png) 44, auto' })).toThrow(RangeError);
  });

  it('takes the -webkit- keyword aliases the browser still parses as a fallback', () => {
    for (const fallback of ['-webkit-grab', '-webkit-grabbing', 'url(a.png), -webkit-zoom-in', '-WEBKIT-ZOOM-OUT']) {
      expect(bakeCursor(PENCIL, { fallback }).endsWith(`, ${fallback}`)).toBe(true);
    }
  });

  it('percent-encodes the payload so no raw # reaches the URI', () => {
    // An unencoded '#' from a color starts a fragment and truncates the SVG.
    const css = bakeCursor(PENCIL, {});
    const uri = css.slice(css.indexOf('data:'), css.indexOf('")'));
    expect(uri).not.toContain('#');
    expect(decodeURIComponent(uri)).toContain('#141418');
  });

  it('draws every halo before any ink', () => {
    // Not cosmetic: with each path stroking its own halo, a later path's halo
    // cuts a white trench through an earlier path's fill where they overlap.
    const svg = decodeURIComponent(bakeCursor(PENCIL, {}));
    const lastHalo = svg.lastIndexOf(`stroke="#ffffff" stroke-width="2.6"`);
    const firstInk = svg.indexOf(`fill="#141418"`);
    expect(lastHalo).toBeGreaterThan(-1);
    expect(firstInk).toBeGreaterThan(lastHalo);
  });

  it('widens a stroke member by the halo width in the halo pass', () => {
    const handled: CursorGlyph = {
      box: 24,
      hotspot: [12, 12],
      paths: [{ role: 'stroke', d: 'M 6 6 L 18 18', width: 1.6 }],
    };
    const svg = decodeURIComponent(bakeCursor(handled, {}));
    // 1.6 of ink needs 1.6 + 2.6 of halo to keep 1.3 proud on either side.
    expect(svg).toContain('stroke-width="4.2"');
    expect(svg).toContain(`stroke="#141418" stroke-width="1.6"`);
  });

  it('keeps a glyph with a radius, a brush ring, at chrome line weight at any size', () => {
    const ring: CursorGlyph = { box: 24, hotspot: [12, 12], radius: 9.9, paths: [{ role: 'stroke', d: 'M 6 6 L 18 18', width: 1.6 }] };
    const svg = decodeURIComponent(bakeCursor(ring, { size: 48 }));
    // Half the authored width in a viewBox drawn twice as large: 1.6 CSS px.
    expect(svg).toContain(`stroke="#141418" stroke-width="0.8"`);
  });

  it('declares the requested size on the svg element', () => {
    const svg = decodeURIComponent(bakeCursor(PENCIL, { size: 32 }));
    // For a cursor image, 1 image px == 1 CSS px, so the declared width IS the
    // rendered size. Nothing else controls it.
    expect(svg).toContain('width="32"');
    expect(svg).toContain('viewBox="0 0 24 24"');
  });

  it('throws above the measured Chrome cap instead of emitting a dud', () => {
    // Chrome drops the image silently at this size; a loud failure here is the
    // whole reason the painted tier exists.
    expect(() => bakeCursor(PENCIL, { size: 160 })).toThrow(/128/);
  });
});

it('refuses an image its halo padding carries past the cap', () => {
  const ring = (box: number): CursorGlyph => ({
    box, hotspot: [128, 128], radius: 125,
    paths: [{ role: 'stroke', d: 'M 128 3 A 125 125 0 1 0 128 253 A 125 125 0 1 0 128 3 Z', width: 3.4 }],
  });
  expect(() => bakeCursor(ring(256), { size: 128 })).toThrow(RangeError);
  expect(decodeURIComponent(bakeCursor(ring(256), { size: 124 }))).toContain('width="128"');
});

const ARROW: CursorGlyph = {
  box: 24,
  hotspot: [12, 4],
  paths: [{ role: 'stroke', d: 'M 12 4 L 12 20', width: 1.6 }],
};

describe('bakeCursor rotation', () => {
  it('emits nothing extra at zero, so an unrotated glyph is untouched', () => {
    expect(bakeCursor(ARROW, { angle: 0 })).toBe(bakeCursor(ARROW, {}));
    expect(decodeURIComponent(bakeCursor(ARROW, { angle: 0 }))).not.toContain('rotate(');
  });

  it('rotates about the box centre', () => {
    const svg = decodeURIComponent(bakeCursor(ARROW, { angle: Math.PI / 2 }));
    expect(svg).toContain('<g transform="rotate(90 12 12)">');
  });

  it('carries the hotspot around with the glyph', () => {
    // Hotspot (12,4) is 8 above the centre; a quarter turn puts it 8 to the
    // right. A hotspot left behind would point at the tail of the arrow.
    expect(bakeCursor(ARROW, { angle: Math.PI / 2, size: 24 })).toContain('") 20 12,');
  });

  it('pads the image to hold a hotspot the turn carries out of the box', () => {
    const offset: CursorGlyph = { box: 24, hotspot: [2, 2], paths: [{ role: 'ink', d: 'M 10 10 L 14 10 L 12 14 Z' }] };
    const css = bakeCursor(offset, { angle: Math.PI / 4 });
    // The corner lands at (12, -2.14): three pixels of padding, then rounded to a pixel.
    expect(decodeURIComponent(css)).toContain('width="30" height="30" viewBox="-3 -3 30 30"');
    expect(css).toContain('") 15 1,');
    expect(() => bakeCursor(offset, { size: 128, angle: Math.PI / 4 })).toThrow(RangeError);
    // A quarter turn lands on the box's far edge, past the last pixel: one pixel of padding holds it.
    const edge = bakeCursor({ ...offset, hotspot: [12, 0] }, { angle: Math.PI / 2 });
    expect(decodeURIComponent(edge)).toContain('width="26"');
    expect(edge).toContain('") 25 13,');
    // One it lands a quarter pixel short of that edge rounds past the last pixel too.
    const near = bakeCursor({ ...offset, hotspot: [12, 0.25] }, { angle: Math.PI / 2 });
    expect(decodeURIComponent(near)).toContain('width="26"');
    expect(near).toContain('") 25 13,');
  });

  it('turns a glyph whose stray arc SVG leaves out, and emits no such arc for Chromium to cap as a dot', () => {
    const glyph: CursorGlyph = {
      box: 24, hotspot: [12, 12],
      paths: [{ role: 'ink', d: 'M 10 10 L 14 10 L 12 14 Z' }, { role: 'stroke', d: 'M 1 1 A 3 3 0 0 1 1 1', width: 2 }],
    };
    const svg = decodeURIComponent(bakeCursor(glyph, { angle: Math.PI / 2 }));
    // Nothing is left of the path to draw, so it has no element at all.
    expect(svg).not.toContain('M 1 1');
    expect(svg).not.toContain('A 3 3');
    // A path with no such arc is emitted as written.
    expect(decodeURIComponent(bakeCursor(ARROW))).toContain('d="M 12 4 L 12 20"');
  });

  it('quantizes to 22.5 degrees', () => {
    // Finer steps make the cursor snap visibly against a smoothly rotating
    // selection; coarser gains nothing. 16 steps is the whole cache bound.
    expect(bakeCursor(ARROW, { angle: 0.1 })).toBe(bakeCursor(ARROW, { angle: 0 }));
    const svg = decodeURIComponent(bakeCursor(ARROW, { angle: 0.3 }));
    expect(svg).toContain('rotate(22.5 12 12)');
  });

  it('normalizes a full turn away', () => {
    expect(bakeCursor(ARROW, { angle: Math.PI / 2 + Math.PI * 2 })).toBe(
      bakeCursor(ARROW, { angle: Math.PI / 2 }),
    );
    expect(bakeCursor(ARROW, { angle: -Math.PI / 2 })).toBe(
      bakeCursor(ARROW, { angle: (3 * Math.PI) / 2 }),
    );
  });
});

it.each([[1, 7], [10, 14], [23, 25], [24, 24], [10.5, 14.5]])(
  'fits the halo of a %spx brush ring in a %spx image', (size, imageSize) => {
    const css = decodeURIComponent(bakeCursor(GLYPHS.brush, { size }));
    const center = Math.round(imageSize / 2);
    expect(css).toContain(`width="${imageSize}" height="${imageSize}"`);
    expect(css).toContain(`") ${center} ${center}, default`);
  },
);

it.each([
  'image-set(), auto',
  'image-set("a.png",), auto',
  'image-set(,"a.png"), auto',
  'image-set(linear-gradient(white, black) 1x), auto',
  'image-set(linear-gradient(rgb(255, 255, 255), black) 1x), auto',
])('rejects malformed or unsupported image sets in %s', (fallback) => {
  expect(() => bakeCursor(PENCIL, { fallback })).toThrow(RangeError);
});

it.each([
  'url("a.png"), /* keyword */ crosshair',
  'url(a.png) 1/**/2, auto',
  'image-set(/* image */ "a.png" calc((1 + 2) * 1x)), auto',
])('keeps valid fallback tokens in %s', (fallback) => {
  expect(bakeCursor(PENCIL, { fallback })).toContain(fallback);
});

describe('a comment the end of a fallback leaves open', () => {
  it.each([
    ['crosshair /* x', 'crosshair /* x*/'],
    ['crosshair /* x *', 'crosshair /* x **/'],
    ['crosshair /*/', 'crosshair /*/*/'],
    ['url(a.png), crosshair/*', 'url(a.png), crosshair/**/'],
    ['crosshair /* closed */', 'crosshair /* closed */'],
  ])('ends there as CSS reads it, and is closed in the value baked from %j', (fallback, baked) => {
    expect(bakeCursor(PENCIL, { fallback }).endsWith(`, ${baked}`)).toBe(true);
  });

  it('is blank alone, and leaves no keyword after an image', () => {
    expect(bakeCursor(PENCIL, { fallback: '/*' })).toMatch(/, default$/);
    expect(bakeCursor(PENCIL, { fallback: '/* crosshair' })).toMatch(/, default$/);
    expect(() => bakeCursor(PENCIL, { fallback: 'url(a.png), /* crosshair' })).toThrow(RangeError);
  });

  it('does not open inside a string', () => {
    expect(bakeCursor(PENCIL, { fallback: 'url("a/*b.png"), crosshair' }).endsWith(', url("a/*b.png"), crosshair')).toBe(true);
  });
});

it.each([
  '\\70\r\nointer',
  'url(icon\\2E png), pointer',
  'url(icon\\2e\r\npng), pointer',
])('reads the escapes of %j as CSS does', (fallback) => {
  expect(bakeCursor(PENCIL, { fallback }).endsWith(`, ${fallback}`)).toBe(true);
});

it.each([
  ['url', `url(${'\\aaaaaa'.repeat(5000)}x b.png), pointer`],
  ['short-escape url', `url(${'\\41 \\-'.repeat(5000)}x b.png), pointer`],
  ['string', `url("${'\\aaaaaa'.repeat(5000)}), pointer`],
])('refuses at once a %s that repeats escapes and never closes', (_, fallback) => {
  expect(() => bakeCursor(PENCIL, { fallback })).toThrow(RangeError);
});

it('folds the case of ASCII letters alone, so a Kelvin sign is no k', () => {
  for (const kelvin of ['\u212a', '\\212a ']) {
    expect(() => bakeCursor(PENCIL, { fallback: `-web${kelvin}it-grab` })).toThrow(RangeError);
  }
  expect(bakeCursor(PENCIL, { fallback: '-WEBKIT-GRAB' }).endsWith(', -WEBKIT-GRAB')).toBe(true);
});

describe('math in a fallback', () => {
  const taken = (fallback: string): boolean => {
    try {
      return bakeCursor(PENCIL, { fallback }).endsWith(`, ${fallback}`);
    } catch (e) {
      expect(e).toBeInstanceOf(RangeError);
      return false;
    }
  };

  it.each([
    ['-webkit-calc(2 + 3)', true], ['calc(2 + 3)', true], ['calc(2 +3)', false], ['calc(2/**/+/**/3)', false], ['calc(2*3)', true],
    ['calc(1x)', false], ['calc(4x / 2x)', true], ['calc(4 / 2x)', false], ['calc(pi)', true], ['calc()', false],
    ['calc(1, 2)', false], ['clamp(1, 2, 3)', true], ['clamp(1, 2)', false], ['min(1, 2, 3)', true], ['pow(2)', false],
    ['round(up, 2.5)', true], ['round(up 2.5)', false], ['mod(5, 2x)', false], ['sin(45deg)', true], ['asin(1)', false],
    ['sin(asin(1))', true], ['sign(-2px)', true], ['(2)', false], ['2px', false],
    ['calc(1px * 2px / 1px / 1px)', true], ['calc(4 / 2x * 1x)', true], ['calc(1x * 1x)', false],
    ['calc(1px * 1px + 1px)', false], ['sqrt(1px * 1px)', false], ['calc(1px * 1px / (2px * 1px))', true],
    ['sign(1px * 1px)', true], ['sin(1deg * 1deg / 1deg)', true], ['sin(1deg * 1deg)', false],
    [String.raw`calc(10\25 / 5%)`, false], [String.raw`calc(10\70 x / 5px)`, true],
    ['calc(50% / 10%)', true], ['calc(1px * 10% / 1px / 5%)', true], ['calc(5%)', false], ['5%', false],
    ['calc(50% / 10px)', false], ['calc(1fr / 1fr)', false], ['round(to-zero, 2.5)', true],
    ['clamp(0, 5, none)', true], ['clamp(none, 5, 9)', true], ['clamp(none, 5, none)', true],
    ['clamp(0, none, 9)', false], ['clamp(none, none, none)', false], ['clamp(none, 5px, none)', false],
    ['clamp(0, 5px, none)', false], ['clamp(none, 5)', false], ['min(none, 5)', false], ['calc(none)', false],
  ])('takes a hotspot of %s: %s', (x, ok) => {
    expect(taken(`url(cursor.png) ${x} 4, crosshair`)).toBe(ok);
    expect(taken(`url(cursor.png) 4 ${x}, crosshair`)).toBe(ok);
  });

  it.each([
    ['calc(1x + 1)', false], ['calc(1x + 1dppx)', true], ['calc(2 * 1x)', true], ['calc(1x * 1x)', false],
    ['calc(2x / 2)', true], ['calc(2x / 2x)', false], ['calc(1dppx +)', false], ['max(1x, 96dpi)', true],
    ['max(1x, 2)', false], ['round(1.5x)', false], ['round(1.5x, 1x)', true], ['-1x', false], ['2', false], ['calc(2)', false],
    ['calc(1x * 1x / 1x)', true], ['calc(1 / (1 / 1x))', true], ['calc(4 / 2x)', false], ['calc(1x * 1px / 1px)', true],
    ['max(1x * 1x / 1x, 2x)', true], ['max(1x * 1x, 2x)', false],
    ['clamp(1x, 2x, none)', true], ['clamp(none, 2x, 3x)', true], ['clamp(none, 2x, none)', true],
    ['clamp(none, none, 2x)', false], ['clamp(1, 2x, none)', false], ['calc(1x * 50% / 25%)', true],
    ['calc(1x * 50%)', false], ['50%', false],
  ])('takes an image-set resolution of %s: %s', (resolution, ok) => {
    for (const option of [resolution, `${resolution} type("image/png")`, `type("image/png") ${resolution}`]) {
      expect(taken(`image-set(url("a.png") ${option}), crosshair`)).toBe(ok);
    }
  });
});

it.each(['(', 'calc('])('reads deeply nested math starting with %s', (opener) => {
  const math = opener.repeat(20_000) + '1' + ')'.repeat(20_000);
  const fallback = `url(a.cur) calc(${math}) 0, pointer`;
  expect(bakeCursor(PENCIL, { fallback })).toContain(fallback);
  expect(() => bakeCursor(PENCIL, { fallback: `url(a.cur) calc(${math.slice(0, -2)}) 0, pointer` }))
    .toThrow('is not a cursor value');
});
