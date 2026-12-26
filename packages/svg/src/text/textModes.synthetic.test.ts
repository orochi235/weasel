/**
 * Export of text the canvas sets in a synthetic italic: Inter's atlas registered upright only, with its outlines
 * behind it, so an italic request is drawn by shearing the upright face.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { boundsOfPath } from '@weasel-js/core';
import { loadFontOutlines, registerFont, registerFontOutlines } from '@weasel-js/font';
import { _resetFontOutlinesForTests, _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { layoutTextPose, resolveTextStyle, textToPathsByPaint } from '@weasel-js/text';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import { serializeSvg } from '../write/serialize';
import { warmSvg } from '../write/warm';
import type { SvgTextNode } from '../types';

const INTER = resolve(import.meta.dirname, '../../../../assets/fonts/inter');
const METRICS = JSON.parse(readFileSync(`${INTER}/inter.json`, 'utf8'));

beforeEach(async () => {
  vi.stubGlobal('fetch', vi.fn((url: string) => Promise.resolve(url.endsWith('.json')
    ? { ok: true, json: () => Promise.resolve(METRICS) }
    : { ok: true, blob: () => Promise.resolve(new Blob(['PNG'])) })));
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 512, height: 256, close: vi.fn() }));
  await registerFont('svg-faux', { weight: 400 }, '/faux.json', '/faux.png');
  registerFontOutlines('svg-faux', { weight: 400 }, new Uint8Array(readFileSync(`${INTER}/inter.ttf`)).buffer);
  await loadFontOutlines('svg-faux', { weight: 400 });
});

afterEach(() => {
  vi.unstubAllGlobals();
  _resetFontOutlinesForTests();
  _resetFontRegistryForTests();
  _resetLayoutCacheForTests();
});

const italic = (text: string): SvgTextNode => ({
  kind: 'text', x: 10, y: 20, width: 60, height: 100, text,
  style: { fontFamily: 'svg-faux', fontSize: 48, fontStyle: 'italic' }, fill: { paint: { kind: 'solid', color: '#c00' } },
});

describe('the automatic viewBox of live text with a layout', () => {
  it('takes in glyph ink a slanted face puts past the line box', async () => {
    const node = italic('IH');
    await warmSvg([node], { textLayout: layoutTextPose });
    const svg = serializeSvg([node], { textLayout: layoutTextPose });
    const [x, y, w, h] = /viewBox="([^"]+)"/.exec(svg)![1]!.split(' ').map(Number);
    const ink = textToPathsByPaint(node, node).map((p) => boundsOfPath(p.path));
    expect(ink.length).toBeGreaterThan(0);
    for (const r of ink) {
      expect(x).toBeLessThanOrEqual(r.x + 1e-6);
      expect(y).toBeLessThanOrEqual(r.y + 1e-6);
      expect(x! + w!).toBeGreaterThanOrEqual(r.x + r.width - 1e-6);
      expect(y! + h!).toBeGreaterThanOrEqual(r.y + r.height - 1e-6);
    }
  });
});

describe('the automatic viewBox of live text written without a layout', () => {
  const viewBox = (node: SvgTextNode, opts = {}): number[] =>
    /viewBox="([^"]+)"/.exec(serializeSvg([node], opts))![1]!.split(' ').map(Number);
  const holds = ([x, y, w, h]: number[], node: SvgTextNode): void => {
    const ink = textToPathsByPaint(node, node).map((p) => boundsOfPath(p.path));
    expect(ink.length).toBeGreaterThan(0);
    for (const r of ink) {
      expect(x).toBeLessThanOrEqual(r.x + 1e-6);
      expect(y).toBeLessThanOrEqual(r.y + 1e-6);
      expect(x! + w!).toBeGreaterThanOrEqual(r.x + r.width - 1e-6);
      expect(y! + h!).toBeGreaterThanOrEqual(r.y + r.height - 1e-6);
    }
  };

  it('takes in glyph ink a slanted face puts past the line box', async () => {
    const node = { ...italic('IH'), width: 10 };
    await warmSvg([node]);
    holds(viewBox(node), node);
  });

  it('is the same whether a layout callback declines the node or is omitted', async () => {
    const node = { ...italic('IH IH IH IH'), style: { ...italic('').style, wrap: true } };
    await warmSvg([node]);
    expect(viewBox(node, { textLayout: () => undefined })).toEqual(viewBox(node));
  });

  it('frames overflowing bottom- and center-aligned lines at the top, where they are written', async () => {
    const top: SvgTextNode = { ...italic('IH\nIH'), height: 20 };
    await warmSvg([top]);
    for (const verticalAlign of ['bottom', 'center'] as const) {
      expect(viewBox({ ...top, verticalAlign })).toEqual(viewBox(top));
    }
  });

  it('steps each line by the node\'s own line height, past a larger run', async () => {
    const node: SvgTextNode = { ...italic(''), text: 'I\nH', runs: [{ text: 'I\n' }, { text: 'H', fontSize: 96 }] };
    await warmSvg([node]);
    const resolved = resolveTextStyle(node.style);
    const second: SvgTextNode = { ...node, y: node.y + resolved.fontSize * resolved.lineHeight, text: 'H', runs: [{ text: 'H', fontSize: 96 }] };
    holds(viewBox(node), second);
  });
});

describe("text: 'embed' in a style its family has no face for", () => {
  it('declares the face it substitutes at its own style, so a reader slants it as the canvas does', async () => {
    const node = italic('Hello');
    await warmSvg([node], { text: 'embed' });
    const svg = serializeSvg([node], { text: 'embed' });
    expect(svg).toContain('font-style="italic"');
    const rules = [...svg.matchAll(/@font-face\{([^}]*)\}/g)].map((m) => m[1]!);
    expect(rules).toHaveLength(1);
    expect(rules[0]).toContain('font-family:"svg-faux";font-weight:400;font-style:normal;');
  });
});
