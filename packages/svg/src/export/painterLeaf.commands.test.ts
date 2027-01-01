/** A painter's text and image commands, written as SVG text and images. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { solid } from '@weasel-js/paint';
import { registerNodeShape } from '@weasel-js/core';
import {
  dropShadowCommand, IDENTITY_COLOR_MATRIX, bitmapSrc, mat3, releaseImage, textCommand, textCommandFromRuns,
  type DrawCommand, type TextDrawCommand,
} from '@weasel-js/renderer';
import { loadFontOutlines, registerFontOutlines, type OutlineFace } from '@weasel-js/font';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { resolveRuns, resolveTextStyle, toRuns } from '@weasel-js/text';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import { svgNodesFromKit, type SvgKitPose, type SvgKitTree } from './fromKit';
import { serializeSvg } from '../write/serialize';
import { applyMatrix } from '../geometry/transform';
import type { SvgGroupNode, SvgImageNode, SvgPathNode, SvgTextNode } from '../types';

const BARS: OutlineFace = {
  unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => 'M0 -0.5L0.2 -0.5L0.2 0L0 0Z',
};
const BOX: SvgKitPose = { x: 10, y: 20, width: 120, height: 40 };
const INK = { fill: { paint: solid('#1f2933') } };

const release: (() => void)[] = [];
beforeEach(async () => {
  registerFontOutlines('bars', {}, new ArrayBuffer(4), { parser: () => BARS });
  await loadFontOutlines('bars');
});
afterEach(() => {
  for (const r of release.splice(0)) r();
  _resetFontOutlinesForTests();
  _resetFontRegistryForTests();
  _resetLayoutCacheForTests();
});

/** The nodes a painter drawing `cmds` at `BOX` is written as, and what it warned. */
function lowered(cmds: DrawCommand[]): { nodes: ReturnType<typeof svgNodesFromKit>; warnings: string[] } {
  release.push(registerNodeShape<unknown, SvgKitPose>({
    id: 'test:lane', matches: (node) => (node.kind as string) === 'lane', paint: () => cmds,
  }));
  const tree: SvgKitTree = { roots: ['a'], childrenOf: () => [], get: () => ({ kind: 'lane', data: {}, pose: BOX }) };
  const warnings: string[] = [];
  return { nodes: svgNodesFromKit(tree, { onWarn: (m) => warnings.push(m) }), warnings };
}

/** The runs `node` resolves to, as the canvas would resolve them from it. */
const resolvedOf = (node: SvgTextNode) => resolveRuns(toRuns(node.runs ?? node.text), resolveTextStyle(node.style));

describe("a painter's text command", () => {
  it("is written at its face's own script size though built before the face loaded", async () => {
    registerFontOutlines('late', {}, new ArrayBuffer(4), {
      parser: () => ({ ...BARS, faceMetrics: { superscript: { size: 0.5, shift: 0.4 } } }),
    });
    const build = () => textCommandFromRuns(18, 20, [{ text: 'x' }, { text: '2', script: 'super' }],
      { fontFamily: 'late', fontSize: 20 }, 104, 20, 'top', INK) as TextDrawCommand;
    const early = build();
    await loadFontOutlines('late');
    const svgOf = (cmd: DrawCommand) => {
      const xml = serializeSvg(lowered([cmd]).nodes);
      release.pop()!();
      return xml;
    };
    expect(svgOf(early)).toBe(svgOf(build()));
  });

  it('is written as SVG text in its box, which resolves to the runs the canvas draws', () => {
    const cmd = textCommand(18, 20, 'Backlog', { fontFamily: 'bars', fontSize: 11 }, 104, 20, 'center', INK) as TextDrawCommand;
    const { nodes, warnings } = lowered([cmd]);
    expect(warnings).toEqual([]);
    const text = nodes[0] as SvgTextNode;
    expect(text).toMatchObject({ kind: 'text', x: 18, y: 20, width: 104, height: 20, text: 'Backlog', verticalAlign: 'center' });
    expect(resolvedOf(text)).toEqual(cmd.runs);
    const xml = serializeSvg(nodes);
    expect(xml).toContain('font-family="bars"');
    expect(xml).toMatch(/<text [^>]*>(<tspan[^>]*>)*Backlog</);
  });

  it('keeps each styled run as it resolved: weight, a raised run, decorations, and faded paint', () => {
    const cmd = textCommandFromRuns(
      0, 0,
      [{ text: 'E = mc' }, { text: '2', script: 'super' }, { text: ' bold', bold: true, underline: true }],
      { fontFamily: 'bars', fontSize: 20, textTransform: 'uppercase' }, 200, 40, undefined, INK,
    );
    const { nodes } = lowered([{ kind: 'group', alpha: 0.5, children: [cmd] }]);
    const text = (nodes[0] as SvgGroupNode).children[0] as SvgTextNode;
    expect(text.text).toBe('E = MC2 BOLD');
    const faded = cmd.runs.map((r) => ({ ...r, fill: { paint: { ...r.fill!.paint, opacity: 0.5 } } }));
    expect(resolvedOf(text)).toEqual(faded);
  });

  it('paints nothing with the cells it does not ink, and keeps their text', () => {
    const cmd = {
      ...textCommandFromRuns(0, 0, [{ text: 'ab\ncd' }, { text: 'ef', underline: true, stroke: { paint: solid('#f00'), width: 1 } }],
        { fontFamily: 'bars', fontSize: 20, underline: true }, 200, 40, undefined, INK),
      inkCells: [[1, 3], [5, 6]] as const,
    } as TextDrawCommand;
    const text = lowered([cmd]).nodes[0] as SvgTextNode;
    expect(text.text).toBe('ab\ncdef');
    const runs = resolvedOf(text).map((r) => ({
      text: r.text, inked: r.fill !== null, stroked: r.stroke !== undefined, ruled: r.underline,
    }));
    expect(runs).toEqual([
      { text: 'a', inked: false, stroked: false, ruled: false },
      { text: 'b\nc', inked: true, stroked: false, ruled: true },
      { text: 'd', inked: false, stroked: false, ruled: false },
      { text: 'e', inked: false, stroked: false, ruled: false },
      { text: 'f', inked: true, stroked: true, ruled: true },
    ]);
  });

  it('takes a world gradient back through the group around it, on its fill and its stroke, so it lands where the canvas paints it', () => {
    const world = { kind: 'linear-gradient' as const, units: 'world' as const, from: { x: 0, y: 0 }, to: { x: 100, y: 0 }, stops: [{ offset: 0, color: '#000000' }, { offset: 1, color: '#ffffff' }] };
    const cmd = textCommandFromRuns(0, 0, [{ text: 'ab', stroke: { paint: world, width: 1 } }], { fontFamily: 'bars', fontSize: 20 }, 100, 40, undefined, { fill: { paint: world } });
    const { nodes } = lowered([{ kind: 'group', transform: mat3.fromAffine([0, 2, -2, 0, 30, 40]), children: [cmd] }]);
    const group = nodes[0] as SvgGroupNode;
    const [run] = (group.children[0] as SvgTextNode).runs!;
    for (const paint of [run!.fill!.paint, run!.stroke!.paint]) {
      if (paint?.kind !== 'linear-gradient') throw new Error('expected a linear gradient');
      const [from, to] = [paint.from, paint.to].map((p) => applyMatrix(group.transform!, p.x, p.y));
      expect([from!.x, from!.y, to!.x, to!.y].map((v) => Math.round(v * 1e6) / 1e6 + 0)).toEqual([0, 0, 100, 0]);
    }
  });

  it('with no box, spans the lines it lays out into, about its anchor', () => {
    const cmd = textCommand(100, 0, 'abcd', { fontFamily: 'bars', fontSize: 10, align: 'center' }, undefined, undefined, undefined, INK);
    const text = lowered([cmd]).nodes[0] as SvgTextNode;
    // Four half-em advances at size 10, centered on x = 100.
    expect(text.width).toBeCloseTo(20);
    expect(text.x).toBeCloseTo(90);
    expect(text.style?.wrap).toBe(false);
  });
});

describe("a painter's image command", () => {
  const bitmap = { width: 4, height: 2, close() {} } as unknown as ImageBitmap;
  afterEach(() => releaseImage(bitmapSrc(bitmap)));

  it('is written as an image of its bitmap, its source as fractions of the bitmap', () => {
    const { nodes, warnings } = lowered([{
      kind: 'image', image: bitmap, x: 10, y: 20, width: 40, height: 20, opacity: 0.5,
      source: { x: 1, y: 0, width: 2, height: 2 }, flipX: true,
    }]);
    expect(warnings).toEqual([]);
    expect(nodes[0]).toEqual<SvgImageNode>({
      kind: 'image', href: bitmapSrc(bitmap), x: 10, y: 20, width: 40, height: 20, opacity: 0.5,
      source: { x: 0.25, y: 0, width: 0.5, height: 1 }, flipX: true,
    });
    expect(serializeSvg(nodes)).toContain('<image ');
  });

  it('writes each sprite of a sprite command as an image, a negative source extent as a flip', () => {
    const sprites = Float32Array.from([0, 0, 8, 8, 0, 0, 2, 2, 1, 8, 0, 8, 8, 4, 0, -2, 2, 1]);
    const { nodes } = lowered([{ kind: 'sprites', image: bitmap, sprites }]);
    const images = (nodes[0] as SvgGroupNode).children;
    expect(images).toHaveLength(2);
    expect(images[1]).toMatchObject({ x: 8, source: { x: 0.5, width: 0.5 }, flipX: true });
  });

  it('keeps nearest sampling, on an image and on each sprite', () => {
    const { nodes } = lowered([
      { kind: 'image', image: bitmap, x: 0, y: 0, width: 40, height: 20, sampling: 'nearest' },
      { kind: 'sprites', image: bitmap, sampling: 'nearest', sprites: Float32Array.from([0, 0, 8, 8, 0, 0, 2, 2, 1]) },
    ]);
    expect((nodes[0] as SvgGroupNode).children).toMatchObject([{ sampling: 'nearest' }, { sampling: 'nearest' }]);
  });

  const past = { x: 2, y: 0, width: 4, height: 2 };
  const pastImage: DrawCommand = { kind: 'image', image: bitmap, x: 0, y: 0, width: 40, height: 20, source: past };
  const pastFlippedSprite: DrawCommand = { kind: 'sprites', image: bitmap, sprites: Float32Array.from([0, 0, 40, 20, 6, 0, -4, 2, 1]) };

  it('writes a source past the bitmap as one image of the crop padded with its edge pixels, an image and a flipped sprite alike', () => {
    // The raster spans bitmap pixels 1..7 by -1..3: the source, and one pixel around it.
    const padded = {
      kind: 'image', href: expect.stringMatching(/^data:image\/png/), x: 0, y: 0, width: 40, height: 20,
      source: { x: 1 / 6, y: 1 / 4, width: 4 / 6, height: 2 / 4 },
    };
    expect(lowered([pastImage]).nodes).toEqual([padded]);
    release.pop()!();
    expect(lowered([pastFlippedSprite]).nodes).toEqual([{ ...padded, flipX: true }]);
  });

  it('fills the part of a source past the bitmap with pieces of its edge pixels where no canvas can pad it', () => {
    const noCanvas = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    release.push(() => noCanvas.mockRestore());
    const pieces = (flipped: boolean) => [
      { x: flipped ? 20 : 0, width: 20, source: { x: 0.5, y: 0, width: 0.5, height: 1 } },
      { x: flipped ? 0 : 20, width: 20, source: { x: 0.875, y: 0, width: 0.125, height: 1 } },
    ];
    const image = lowered([pastImage]).nodes[0] as SvgGroupNode;
    expect(image.children).toMatchObject(pieces(false));
    release.pop()!();
    const sprite = lowered([pastFlippedSprite]).nodes[0] as SvgGroupNode;
    expect(sprite.children).toMatchObject(pieces(true).map((p) => ({ ...p, flipX: true })));
  });
});

it("still leaves out a shader command, which SVG cannot draw, saying so", () => {
  const { nodes, warnings } = lowered([{
    kind: 'shader', program: { id: 'glow' } as never, uniforms: {}, bounds: { x: 0, y: 0, width: 10, height: 10 },
  }]);
  expect(nodes).toEqual([]);
  expect(warnings).toEqual(['a shader draw command from painter test:lane has no SVG lowering and is left out']);
});

describe("a painter's blurred drop shadow", () => {
  const BOXED = { x: 0, y: 0, width: 60, height: 30 };

  it("is written in the shadow's color, faded once by the group around its layers", () => {
    const { nodes, warnings } = lowered([dropShadowCommand(BOXED, 0, { x: 0, y: 0, blur: 8 }, 'rgb(51 102 204 / 0.4)')]);
    expect(warnings).toEqual([]);
    const shadow = nodes[0] as SvgGroupNode;
    expect(shadow.opacity).toBeCloseTo(0.4, 10);
    const xml = serializeSvg(nodes);
    expect(xml.match(/#3366cc/g)).toHaveLength(7);
    expect(xml).not.toContain('#000');
  });

  it('is reported where the color matrix around its paint is not one color', () => {
    const matrix = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0];
    const { warnings } = lowered([{ kind: 'group', colorMatrix: matrix, children: [{ kind: 'path', path: { kind: 'rect', ...BOXED }, ...INK }] }]);
    expect(warnings).toEqual(['a group color matrix from painter test:lane is not written']);
  });
});

describe("a painter's group that asks for nothing", () => {
  const ink = { kind: 'path' as const, path: { kind: 'rect' as const, x: 0, y: 0, width: 60, height: 30 }, ...INK };

  it('fades each path by itself under a blend that is source-over by its factors', () => {
    const { nodes, warnings } = lowered([{
      kind: 'group', alpha: 0.5, composite: { source: 'one', destination: 'one-minus-source-alpha' }, children: [ink, ink],
    }]);
    expect(warnings).toEqual([]);
    const group = nodes[0] as SvgGroupNode;
    expect(group.opacity).toBeUndefined();
    expect(group.children.map((c) => (c as SvgPathNode).fill)).toEqual([0, 1].map(() => expect.objectContaining({ opacity: 0.5 })));
  });

  it('is written plain under an identity color matrix, and in a shadow color around one', () => {
    const neutral = { kind: 'group' as const, colorMatrix: IDENTITY_COLOR_MATRIX.slice(), children: [ink] };
    const red = [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0];
    const { nodes, warnings } = lowered([neutral, { kind: 'group', colorMatrix: red, children: [neutral] }]);
    expect(warnings).toEqual([]);
    const xml = serializeSvg(nodes);
    expect(xml).toContain('#1f2933');
    expect(xml).toContain('#ff0000');
  });
});
