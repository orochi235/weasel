import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { Clip } from '@weasel-js/animator';
import { registerFontOutlines } from '@weasel-js/core';
import { _resetFallbackForTests, _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import type { SvgNode, SvgTextMode, SvgTextNode } from '../types';
import { warmSvg } from '../write/warm';
import { serializeCssAnimatedSvg } from './css';
import { serializeSmilAnimatedSvg } from './smil';

function interBytes(embeddable = true): ArrayBuffer {
  const file = readFileSync(resolve(import.meta.dirname, '../../../../assets/fonts/inter/inter.ttf'));
  // Built in this realm: the registry tells a buffer by `instanceof ArrayBuffer`.
  const out = new ArrayBuffer(file.byteLength);
  new Uint8Array(out).set(file);
  const view = new DataView(out);
  for (let i = 0; !embeddable && i < view.getUint16(4); i++) {
    const at = 12 + i * 16;
    // OS/2's `fsType`, set to restricted license.
    if (view.getUint32(at) === 0x4f532f32) view.setUint16(view.getUint32(at + 8) + 8, 0x0002);
  }
  return out;
}

afterEach(() => {
  _resetFallbackForTests();
  _resetFontOutlinesForTests();
  _resetFontRegistryForTests();
  _resetLayoutCacheForTests();
});

const RED = { paint: { kind: 'solid', color: '#c00' } } as const;
const BLUE = { paint: { kind: 'solid', color: '#00c' } } as const;
const label = (extra: Partial<SvgTextNode> = {}): SvgTextNode => ({
  kind: 'text', id: 'label', x: 0, y: 0, width: 200, height: 60, text: 'Hi', style: { fontFamily: 'inter-test', fontSize: 32 }, fill: RED, ...extra,
});
const clipOf = (prop: string, from: string | number, to: string | number): Clip => ({
  version: 1, tracks: [{ kind: 'sampled', target: `label.${prop}`, keys: [{ t: 0, value: from }, { t: 1000, value: to }] }],
});
const FILL = clipOf('fill', '#cc0000', '#0000cc');

const WRITERS = { css: serializeCssAnimatedSvg, smil: serializeSmilAnimatedSvg };
async function written(
  node: SvgNode, clip: Clip, text: SvgTextMode = 'outline', writer: keyof typeof WRITERS = 'css', embeddable = true,
): Promise<{ svg: SVGSVGElement; xml: string; warnings: string[] }> {
  registerFontOutlines('inter-test', {}, interBytes(embeddable));
  await warmSvg([node], { text });
  const warnings: string[] = [];
  const xml = WRITERS[writer]([node], clip, { text, onWarn: (m) => warnings.push(m) });
  return { svg: new DOMParser().parseFromString(xml, 'image/svg+xml').documentElement as unknown as SVGSVGElement, xml, warnings };
}
/** The fill each glyph path under the label states, `null` where it takes the group's. */
const fillsUnder = (svg: Element): (string | null)[] => [...svg.querySelectorAll('#label path')].map((p) => p.getAttribute('fill'));

describe('an animated text written as its outlines', () => {
  it('has its solid fill on the group its id names, which the animation moves', async () => {
    const { svg, xml, warnings } = await written(label(), FILL);
    expect(warnings).toEqual([]);
    expect(xml).toMatch(/#label \{ animation: label-fill /);
    expect(svg.querySelector('#label')!.getAttribute('fill')).toBe('#c00');
    expect(fillsUnder(svg)).toEqual([null]);
  });

  it('does so in SMIL, and where a face that forbids embedding is outlined', async () => {
    const smil = await written(label(), FILL, 'outline', 'smil');
    expect(smil.warnings).toEqual([]);
    expect(smil.svg.querySelector('#label > animate[attributeName="fill"]')).not.toBeNull();
    expect(fillsUnder(smil.svg)).toEqual([null]);

    const embed = await written(label(), FILL, 'embed', 'css', false);
    expect(embed.warnings).toEqual([expect.stringMatching(/forbids embedding/)]);
    expect(embed.xml).toContain('label-fill');
    expect(fillsUnder(embed.svg)).toEqual([null]);
  });

  it('skips a fill its outlines cannot take from the group, with a warning', async () => {
    const run = label({ text: 'Hi there', runs: [{ text: 'Hi ' }, { text: 'there', fill: BLUE }] });
    // Stroked glyphs under a skew hold their paints in a frame of their own.
    const framed = label({ stroke: { ...BLUE, width: 2 }, transform: [2, 0, 0, 1] });
    for (const node of [run, framed]) {
      const { svg, xml, warnings } = await written(node, FILL);
      expect(warnings).toEqual(['label.fill moves fill, which CSS cannot animate on text written as outlines; it is skipped']);
      expect(xml).not.toContain('@keyframes');
      expect(fillsUnder(svg)).not.toContain(null);
    }
  });

  it('skips a font size, which its outlines have none of, and keeps an opacity', async () => {
    const size = await written(label(), clipOf('font-size', 32, 64));
    expect(size.warnings).toEqual(['label.font-size moves font-size, which CSS cannot animate on text written as outlines; it is skipped']);
    const faded = await written(label(), clipOf('opacity', 0, 1));
    expect(faded.warnings).toEqual([]);
    expect(faded.xml).toContain('label-opacity');
  });

  it('fades its fill only where no stroke is drawn as a filled shape under the same group', async () => {
    const fade = clipOf('fill-opacity', 0, 1);
    expect((await written(label({ stroke: { ...BLUE, width: 2 } }), fade)).warnings).toEqual([]);
    const penned = await written(label({ stroke: { ...BLUE, width: 2, nib: { angle: 0.5, ratio: 0.2 } } }), fade);
    expect(penned.warnings).toContain('label.fill-opacity moves fill-opacity, which CSS cannot animate on text written as outlines; it is skipped');
    expect(fillsUnder(penned.svg)).toEqual([null, '#00c']);
  });

  it('takes the fill of the group around it where the text does', async () => {
    const node: SvgNode = { kind: 'group', id: 'g', fill: { kind: 'solid', color: '#c00' }, children: [label({ inherits: { fill: true } })] };
    const { svg } = await written(node, { version: 1, tracks: [{ kind: 'sampled', target: 'g.fill', keys: [{ t: 0, value: '#cc0000' }, { t: 1000, value: '#0000cc' }] }] });
    expect(svg.querySelector('#label')!.getAttribute('fill')).toBeNull();
    expect(fillsUnder(svg)).toEqual([null]);
  });
});
