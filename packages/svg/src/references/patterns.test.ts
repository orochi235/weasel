import { describe, it, expect } from 'vitest';
import { serializeSvg } from '../write/serialize';
import { parseSvg } from '../read/parse';
import type { SvgNode } from '../types';
import { composePatternTransform, type Paint, type PatternPaint, type TilePatternSpec } from '@weasel-js/paint';
import { trimNumber } from '../geometry/transform';

function patternedRect(pattern: Paint): SvgNode[] {
  return [{
    kind: 'path',
    path: { kind: 'rect', x: 0, y: 0, width: 100, height: 50 },
    fill: { kind: 'gradient', paint: pattern },
  }];
}

function firstFill(nodes: SvgNode[]): Paint | undefined {
  const n = nodes[0];
  if (n?.kind !== 'path') return undefined;
  return n.fill.kind === 'gradient' ? n.fill.paint : undefined;
}

const TILES: TilePatternSpec[] = [
  { kind: 'hatch', color: '#0fb5a8' },
  { kind: 'crosshatch', color: '#c84edb', size: 8, lineWidth: 1.5 },
  { kind: 'dots', color: '#f4c43c', size: 10, radius: 2 },
  { kind: 'chunks', color: '#e2574c', bg: '#1d2733', size: 24, seed: 7 },
];

describe('pattern serialization', () => {
  it.each(TILES)('round-trips the $kind tile', (spec) => {
    const svg = serializeSvg(patternedRect({ ...spec }));
    expect(svg).toContain('<pattern ');
    expect(svg).toContain('patternUnits="userSpaceOnUse"');

    const back = firstFill(parseSvg(svg).nodes);
    expect(back).toBeDefined();
    expect(back).toEqual({ ...spec, units: 'world' });
  });

  it('emits the tile as real geometry, not just the spec attribute', () => {
    const svg = serializeSvg(patternedRect({ ...TILES[0] }));
    // A viewer with no weasel knowledge still renders hatching.
    expect(svg).toContain('<line ');
    expect(svg).toContain('stroke="#0fb5a8"');
  });

  it('emits dots as a circle and chunks over a background rect', () => {
    const dots = serializeSvg(patternedRect({ ...TILES[2] }));
    expect(dots).toContain('<circle ');

    const chunks = serializeSvg(patternedRect({ ...TILES[3] }));
    expect(chunks).toContain('<rect ');
    expect(chunks).toContain('fill="#1d2733"');
    expect(chunks).toContain('<ellipse ');
  });

  it('carries the tile origin as a translation, which moves its artwork with it', () => {
    const paint: Paint = {
      ...TILES[0], origin: { x: 12, y: -4 },
    };
    const svg = serializeSvg(patternedRect(paint));
    expect(svg).toContain('patternTransform="matrix(1 0 0 1 12 -4)"');
    expect(svg).not.toMatch(/<pattern [^>]*\s[xy]="/);

    const back = firstFill(parseSvg(svg).nodes) as PatternPaint;
    expect(back.origin).toEqual({ x: 12, y: -4 });
  });

  it('writes a transform as patternTransform, folding the origin into it', () => {
    const transform = composePatternTransform({ rotation: Math.PI / 6, scaleX: 2, skewX: 0.25 });
    const paint: Paint = {
      ...TILES[0], origin: { x: 12, y: -4 }, transform,
    };
    const svg = serializeSvg(patternedRect(paint));
    const [a, b, c, d] = transform.map((n) => trimNumber(n));
    expect(svg).toContain(`patternTransform="matrix(${a} ${b} ${c} ${d} 12 -4)"`);
    expect(svg).not.toMatch(/<pattern [^>]*\sx="/);

    const back = firstFill(parseSvg(svg).nodes) as PatternPaint;
    expect(back.origin!.x).toBeCloseTo(12, 5);
    expect(back.origin!.y).toBeCloseTo(-4, 5);
    back.transform!.forEach((v, i) => expect(v).toBeCloseTo(transform[i], 5));
  });

  it('omits patternTransform for an identity transform', () => {
    const svg = serializeSvg(patternedRect({
      ...TILES[0], transform: [1, 0, 0, 1] as const,
    }));
    expect(svg).not.toContain('patternTransform');
  });

  it('reads a hand-written patternTransform list and x/y into origin and transform', () => {
    const spec = JSON.stringify(TILES[0]).replace(/"/g, '&quot;');
    const doc = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>'
      + '<pattern id="p" patternUnits="userSpaceOnUse" width="5" height="5" x="2" y="0" '
      + `patternTransform="translate(10 20) rotate(90) skewX(45)" data-weasel-tile="${spec}"/>`
      + '</defs><rect x="0" y="0" width="100" height="100" fill="url(#p)"/></svg>';
    const back = firstFill(parseSvg(doc).nodes) as PatternPaint;
    // M = T(10, 20) · R(90°) · K(45°); the tile starts at M · (2, 0) = (10, 22).
    expect(back.origin!.x).toBeCloseTo(10, 5);
    expect(back.origin!.y).toBeCloseTo(22, 5);
    [0, 1, -1, 1].forEach((v, i) => expect(back.transform![i]).toBeCloseTo(v, 5));
  });

  it('reads a pattern x/y as a length: a unit converts, a percentage is of the viewport, and an unreadable one is 0', () => {
    const spec = JSON.stringify(TILES[0]).replace(/"/g, '&quot;');
    const read = (x: string, y: string) => firstFill(parseSvg('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><defs>'
      + `<pattern id="p" patternUnits="userSpaceOnUse" width="5" height="5" x="${x}" y="${y}" data-weasel-tile="${spec}"/>`
      + '</defs><rect width="100" height="100" fill="url(#p)"/></svg>').nodes) as PatternPaint;
    expect(read('10%', '1in').origin).toEqual({ x: 20, y: 96 });
    expect(read('', 'abc').origin).toBeUndefined();
  });

  it('warns and drops a pattern carrying a TextureHandle', () => {
    const warnings: string[] = [];
    const svg = serializeSvg(
      patternedRect({ kind: 'texture', texture: { id: 'tex_1' } }),
      { onWarn: (m) => warnings.push(m) },
    );
    expect(svg).not.toContain('<pattern ');
    expect(svg).toMatch(/fill="url\(#pat\d+\) none"/);
    expect(warnings.join(' ')).toContain('TextureHandle');
  });

  it('warns and drops a tile whose size holds no pixel or is infinite, which no pattern extent can hold', () => {
    for (const size of [-4096, Infinity]) {
      const warnings: string[] = [];
      const svg = serializeSvg(patternedRect({ kind: 'chunks', color: 'red', size }), { onWarn: (m) => warnings.push(m) });
      expect(svg).not.toContain('<pattern ');
      expect(warnings.join(' ')).toContain('tile size');
    }
  });

  it('says the TextureHandle warning once however many textures the document fills with', () => {
    const warnings: string[] = [];
    serializeSvg(
      [
        ...patternedRect({ kind: 'texture', texture: { id: 'tex_1' } }),
        ...patternedRect({ kind: 'texture', texture: { id: 'tex_2' } }),
      ],
      { onWarn: (m) => warnings.push(m) },
    );
    expect(warnings.filter((m) => m.includes('TextureHandle'))).toHaveLength(1);
  });

  describe('an image pattern', () => {
    const IMAGE: Paint = {
      kind: 'image', src: 'data:image/png;base64,iVBORw0KGgo=', width: 24, height: 12,
    };

    const imagePattern = (pattern: string, image: string) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
      + `<defs><pattern id="p" patternUnits="userSpaceOnUse" ${pattern}><image href="tile.png" ${image}/></pattern></defs>`
      + '<rect x="0" y="0" width="100" height="100" fill="url(#p)"/></svg>';

    it('round-trips through a pattern holding one <image>', () => {
      const svg = serializeSvg(patternedRect(IMAGE));
      expect(svg).toContain('<image href="data:image/png;base64,iVBORw0KGgo=" width="24" height="12"');
      const { nodes, warnings } = parseSvg(svg);
      expect(warnings).toEqual([]);
      expect(nodes).toHaveLength(1);
      expect(firstFill(nodes)).toEqual({ ...IMAGE, units: 'world' });
    });

    it('carries its origin and transform as a tile does', () => {
      const transform = composePatternTransform({ rotation: Math.PI / 4 });
      const svg = serializeSvg(patternedRect({ ...IMAGE, origin: { x: 5, y: 6 }, transform }));
      const back = firstFill(parseSvg(svg).nodes) as PatternPaint;
      expect(back.origin!.x).toBeCloseTo(5, 5);
      expect(back.origin!.y).toBeCloseTo(6, 5);
      back.transform!.forEach((v, i) => expect(v).toBeCloseTo(transform[i], 5));
    });

    it('reads another editor\'s bitmap pattern, xlink:href and all', () => {
      const doc = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100">'
        + '<defs><pattern id="p" patternUnits="userSpaceOnUse" width="10" height="20">'
        + '<image xlink:href="tile.png" x="0" y="0" width="10" height="20"/></pattern></defs>'
        + '<rect x="0" y="0" width="100" height="100" fill="url(#p)"/></svg>';
      expect(firstFill(parseSvg(doc).nodes)).toEqual({ kind: 'image', src: 'tile.png', width: 10, height: 20, units: 'world' });
    });

    it('drops a pattern whose picture does not fill the tile', () => {
      const doc = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        + '<defs><pattern id="p" patternUnits="userSpaceOnUse" width="10" height="10">'
        + '<image href="tile.png" x="2" width="5" height="5"/></pattern></defs>'
        + '<rect x="0" y="0" width="100" height="100" fill="url(#p)"/></svg>';
      const { nodes, warnings } = parseSvg(doc);
      expect(firstFill(nodes)).toBeUndefined();
      expect(warnings.join(' ')).toContain('unsupported pattern');
    });

    it('reads a picture placed at the tile\'s own x and y, and drops one the tile\'s box cuts', () => {
      const read = (image: string) => firstFill(parseSvg(imagePattern('x="10" y="5" width="20" height="20"', `${image} width="20" height="20"`)).nodes);
      expect(read('x="10" y="5"')).toMatchObject({ kind: 'image', origin: { x: 10, y: 5 }, width: 20, height: 20 });
      expect(read('')).toBeUndefined();
    });

    it('takes its settings and its picture from the pattern its href names', () => {
      const image = '<image href="a.png" width="20" height="20" preserveAspectRatio="none"/>';
      const read = (defs: string) => firstFill(parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs><rect width="50" height="50" fill="url(#p)"/></svg>`).nodes);
      const paint = { kind: 'image', src: 'a.png', width: 20, height: 20, origin: { x: 3, y: 4 }, units: 'world' };
      const settings = 'patternUnits="userSpaceOnUse" width="20" height="20" patternTransform="translate(3 4)"';
      expect(read(`<pattern id="base" ${settings}/><pattern id="p" href="#base">${image}</pattern>`)).toEqual(paint);
      expect(read(`<pattern id="p" href="#base"/><pattern id="base" ${settings}>${image}</pattern>`)).toEqual(paint);
    });

    it('reads patternContentUnits by its value', () => {
      const read = (units: string) => firstFill(parseSvg(imagePattern(`width="20" height="10" patternContentUnits="${units}"`, 'width="20" height="10"')).nodes);
      expect(read('userSpaceOnUse')).toMatchObject({ kind: 'image', width: 20, height: 10 });
      expect(read('objectBoundingBox')).toBeUndefined();
    });

    it('takes a percentage of the viewport each shape it fills is in', () => {
      const rect = '<rect width="9" height="9" fill="url(#p)"/>';
      const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="100"><defs>'
        + '<pattern id="p" patternUnits="userSpaceOnUse" x="50%" width="25%" height="10"><image href="a.png" x="50%" width="25%" height="10" preserveAspectRatio="none"/></pattern>'
        + `</defs>${rect}<svg width="100" height="50">${rect}</svg><svg width="200" height="50">${rect}</svg></svg>`);
      expect(nodes.map((n) => firstFill([n]))).toMatchObject([
        { width: 100, origin: { x: 200, y: 0 } }, { width: 25, origin: { x: 50, y: 0 } }, { width: 50, origin: { x: 100, y: 0 } },
      ]);
    });

    it('drops a pattern whose picture takes a size of its own, which may not fill the tile', () => {
      for (const size of ['width="auto" height="auto"', 'width="20"', '']) {
        const { nodes, warnings } = parseSvg(imagePattern('width="20" height="20"', size));
        expect(firstFill(nodes)).toBeUndefined();
        expect(warnings.join(' ')).toContain('unsupported pattern');
      }
    });

    it('drops a pattern whose picture is transformed in the tile', () => {
      const doc = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        + '<defs><pattern id="p" patternUnits="userSpaceOnUse" width="20" height="10">'
        + '<image href="tile.png" width="20" height="10" transform="rotate(45 10 5)"/></pattern></defs>'
        + '<rect x="0" y="0" width="100" height="100" fill="url(#p)"/></svg>';
      const { nodes, warnings } = parseSvg(doc);
      expect(firstFill(nodes)).toBeUndefined();
      expect(warnings.join(' ')).toContain('unsupported pattern');
    });

    it('warns that a picture fitted by preserveAspectRatio is read stretched', () => {
      const doc = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
        + '<defs><pattern id="p" patternUnits="userSpaceOnUse" width="20" height="10">'
        + '<image href="tile.png" width="20" height="10" preserveAspectRatio="xMidYMid meet"/></pattern></defs>'
        + '<rect x="0" y="0" width="100" height="100" fill="url(#p)"/></svg>';
      const { nodes, warnings } = parseSvg(doc);
      expect(firstFill(nodes)).toMatchObject({ kind: 'image', width: 20, height: 10 });
      expect(warnings.join(' ')).toContain('preserveAspectRatio');
    });

    it('reads its tile and picture sizes as lengths, units and all', () => {
      const { nodes } = parseSvg(imagePattern('width="1in" height="1in"', 'width="96px" height="96px"'));
      expect(firstFill(nodes)).toEqual({ kind: 'image', src: 'tile.png', width: 96, height: 96, units: 'world' });
      expect(firstFill(parseSvg(imagePattern('width="1in" height="1in"', 'width="1in" height="1in"')).nodes))
        .toMatchObject({ width: 96, height: 96 });
    });

    it('warns that a picture with no preserveAspectRatio is fitted by the default and read stretched', () => {
      const { nodes, warnings } = parseSvg(imagePattern('width="100" height="100"', 'width="100" height="100"'));
      expect(firstFill(nodes)).toMatchObject({ kind: 'image', width: 100, height: 100 });
      expect(warnings.join(' ')).toContain('preserveAspectRatio');
    });

    it("carries the picture's opacity onto the paint, under the fill-opacity", () => {
      expect(firstFill(parseSvg(imagePattern('width="10" height="10"', 'width="10" height="10" opacity="0.25"')).nodes))
        .toMatchObject({ kind: 'image', opacity: 0.25 });
      const faded = imagePattern('width="10" height="10"', 'width="10" height="10" style="opacity:0.25"')
        .replace('fill="url(#p)"', 'fill="url(#p)" fill-opacity="0.5"');
      expect(firstFill(parseSvg(faded).nodes)).toMatchObject({ opacity: 0.125 });
    });

    it('reads a picture that is not displayed, or hidden, as a tile that paints nothing', () => {
      for (const hide of ['display="none"', 'style="display:none"', 'visibility="hidden"']) {
        const { nodes } = parseSvg(imagePattern('width="10" height="10"', `width="10" height="10" ${hide}`));
        expect(firstFill(nodes)).toMatchObject({ kind: 'image', opacity: 0 });
      }
    });

    it("hides a picture whose pattern is defined inside something hidden, unless it shows itself", () => {
      const read = (own: string) => parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><g visibility="hidden"><defs><pattern id="p" patternUnits="userSpaceOnUse" width="8" height="8">'
        + `<image href="a.png" width="8" height="8" preserveAspectRatio="none"${own}/></pattern></defs></g><rect width="10" height="10" fill="url(#p)"/></svg>`).nodes.slice(-1);
      expect(firstFill(read(''))).toMatchObject({ kind: 'image', opacity: 0 });
      expect(firstFill(read(' visibility="visible"'))).not.toHaveProperty('opacity');
    });

    it('warns and drops one with no tile extent, which SVG cannot size', () => {
      const warnings: string[] = [];
      const svg = serializeSvg(patternedRect({ kind: 'image', src: 'tile.png' }), { onWarn: (m) => warnings.push(m) });
      expect(svg).not.toContain('<pattern ');
      expect(warnings.join(' ')).toContain('width and height');
    });
  });

  it('drops a hand-authored pattern with a warning rather than guessing', () => {
    const foreign = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">'
      + '<defs><pattern id="p" width="4" height="4"><circle cx="2" cy="2" r="1"/></pattern></defs>'
      + '<rect x="0" y="0" width="10" height="10" fill="url(#p)"/>'
      + '</svg>';
    const { warnings } = parseSvg(foreign);
    expect(warnings.join(' ')).toContain('data-weasel-tile');
  });

  it('drops a tile whose optional fields are not of their kinds, rather than failing on export', () => {
    for (const spec of [
      { kind: 'chunks', color: '#e2574c', bg: 7 },
      { kind: 'dots', color: '#f4c43c', radius: '2' },
      { kind: 'hatch', color: '#0fb5a8', size: null },
    ]) {
      const attr = JSON.stringify(spec).replace(/"/g, '&quot;');
      const doc = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">'
        + `<defs><pattern id="p" patternUnits="userSpaceOnUse" width="4" height="4" data-weasel-tile="${attr}"/></defs>`
        + '<rect width="10" height="10" fill="url(#p)"/></svg>';
      const { nodes, warnings } = parseSvg(doc);
      expect(firstFill(nodes)).toBeUndefined();
      expect(warnings.join(' ')).toContain('not a tile spec');
      expect(() => serializeSvg(nodes)).not.toThrow();
    }
  });

  it("keeps only a tile kind's own fields", () => {
    const attr = JSON.stringify({ kind: 'hatch', color: '#0fb5a8', size: 8, bg: '#000', extra: 1 }).replace(/"/g, '&quot;');
    const doc = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">'
      + `<defs><pattern id="p" patternUnits="userSpaceOnUse" width="8" height="8" data-weasel-tile="${attr}"/></defs>`
      + '<rect width="10" height="10" fill="url(#p)"/></svg>';
    expect(firstFill(parseSvg(doc).nodes)).toEqual({ kind: 'hatch', color: '#0fb5a8', size: 8, units: 'world' });
  });

  it('does not warn about <pattern> as an unsupported defs child', () => {
    const svg = serializeSvg(patternedRect({ ...TILES[0] }));
    const { warnings } = parseSvg(svg);
    expect(warnings.join(' ')).not.toContain('unsupported <defs> child');
  });
});

describe('pattern placement warnings', () => {
  it("warns that a pattern in 'bounds' units is written in user space", () => {
    const warnings: string[] = [];
    serializeSvg(patternedRect({ ...TILES[0], units: 'bounds', origin: { x: 5, y: 5 } } as Paint), { onWarn: (m) => warnings.push(m) });
    expect(warnings.some((w) => w.includes("'bounds'"))).toBe(true);
  });

  it("reports an image pattern's unreadable patternTransform", () => {
    const { warnings } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><defs><pattern id="p" patternUnits="userSpaceOnUse" width="10" height="10" patternTransform="skewQ(3)"><image href="a.png" width="10" height="10"/></pattern></defs><rect width="5" height="5" fill="url(#p)"/></svg>');
    expect(warnings.some((w) => w.includes('skewQ'))).toBe(true);
  });
});
