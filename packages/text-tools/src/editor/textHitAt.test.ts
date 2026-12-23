/**
 * `textHitAt` over a text-along node hiding its text: the curved glyphs answer for the hidden text, and the text's own
 * box does not. The face draws each glyph as a bar 20 wide and 50 tall on a 60 advance, so where the glyphs are is
 * worked out by hand.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { registerFontOutlines, type OutlineFace } from '@weasel-js/font';
import { _resetFontRegistryForTests, _resetFontOutlinesForTests } from '@weasel-js/font/test-seams';
import { _resetLayoutCacheForTests } from '@weasel-js/text/test-seams';
import { pathFromD } from '@weasel-js/geom';
import { isTextData, loadTextOutlines, type TextOutlineSource } from '@weasel-js/text';
import { textHitAt, type TextReads } from './textHitAt';
import { asNodeId, createScene, PATH_EFFECT_DERIVATIONS, pathEffectNode, withPathEffectsRegistry, type RectPose } from '@weasel-js/core';
import { withTextPainter } from '../testing/textPainter';

withTextPainter();

const BARS: OutlineFace = {
  unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.6, kernOf: () => 0, glyphD: () => 'M0 -0.5L0.2 -0.5L0.2 0L0 0Z',
};
const T = asNodeId('t');
const P = asNodeId('p');
const FX = asNodeId('fx');
const TEXT: TextOutlineSource = {
  text: 'Hi', style: { fontFamily: 'bars', fontSize: 100 }, fill: { paint: { kind: 'solid', color: '#000' } },
};
const READ: TextReads<unknown> = {
  isText: isTextData,
  text: (d) => (d as { text: string }).text,
  style: (d) => (d as TextOutlineSource).style,
  runs: () => undefined,
  verticalAlign: () => undefined,
  padding: () => undefined,
};

beforeEach(() => {
  _resetFontRegistryForTests();
  _resetFontOutlinesForTests();
  _resetLayoutCacheForTests();
});

/** Each glyph a bar with a hole through it, as an O or the bowl of a d has. */
const RINGS: OutlineFace = { ...BARS, glyphD: () => `${BARS.glyphD(0)} M0.05 -0.45L0.05 -0.05L0.15 -0.05L0.15 -0.45Z` };

async function curved(hideSources: boolean, face = BARS) {
  registerFontOutlines('bars', {}, new ArrayBuffer(4), { parser: () => face });
  await loadTextOutlines(TEXT);
  return createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    registry: withPathEffectsRegistry(),
    initial: [
      { id: T, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 400, height: 120 }, data: TEXT, hidden: hideSources },
      { id: P, kind: 'mark', layer: 'main', pose: { x: 0, y: 300, width: 400, height: 1 }, data: { path: pathFromD('M0 300 L400 300') }, hidden: hideSources },
      { ...pathEffectNode({ kind: 'textAlong', hideSources }, [T, P], 'main', PATH_EFFECT_DERIVATIONS), id: FX },
    ],
  });
}

describe('textHitAt over a text-along node', () => {
  it('answers the hidden text, caret at its end, where the curved glyphs are', async () => {
    const scene = await curved(true);
    expect(textHitAt(scene, READ, 10, 280)).toEqual({ id: 't', caret: 2 });
    expect(textHitAt(scene, READ, 70, 280)).toEqual({ id: 't', caret: 2 });
  });

  it("answers nothing between the glyphs, or on the hidden text's own box", async () => {
    const scene = await curved(true);
    expect(textHitAt(scene, READ, 40, 280)).toBeNull();
    expect(textHitAt(scene, READ, 50, 60)).toBeNull();
  });

  it("answers in a glyph's counter too, not only on its ink", async () => {
    const scene = await curved(true, RINGS);
    expect(textHitAt(scene, READ, 10, 280)).toEqual({ id: 't', caret: 2 });
    expect(textHitAt(scene, READ, 40, 280)).toBeNull();
  });

  it('answers the glyphs an open edit shows, caret at the end of the shown text', async () => {
    const scene = await curved(true);
    expect(textHitAt(scene, READ, 130, 280)).toBeNull();
    scene.overrides.set(T, { data: (d) => ({ ...(d as TextOutlineSource), text: 'Hi!!!' }) });
    expect(textHitAt(scene, READ, 130, 280)).toEqual({ id: 't', caret: 5 });
  });

  it('leaves an effect showing its sources alone', async () => {
    const scene = await curved(false);
    expect(textHitAt(scene, READ, 10, 280)).toBeNull();
  });
});

describe('textHitAt on text sized in screen pixels', () => {
  it('places the caret on the glyphs laid out at the view scale', async () => {
    registerFontOutlines('bars', {}, new ArrayBuffer(4), { parser: () => BARS });
    const px: TextOutlineSource = { ...TEXT, style: { fontFamily: 'bars', fontSize: { px: 50 } } };
    await loadTextOutlines(px);
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{ id: T, kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 400, height: 120 }, data: px }],
    });
    // At scale 2 each glyph is 15 wide, so x = 28 is in the i's right half; at scale 1 it is in the H's.
    expect(textHitAt(scene, READ, 28, 10, { scale: 2 })).toEqual({ id: 't', caret: 2 });
    expect(textHitAt(scene, READ, 28, 10)).toEqual({ id: 't', caret: 1 });
  });
});

describe('textHitAt among other nodes', () => {
  const RECT = { x: 0, y: 0, width: 400, height: 120 };
  const text = (id: string, pose: RectPose, more: object = {}) =>
    ({ id: asNodeId(id), kind: 'mark' as const, layer: 'main' as const, pose, data: { ...TEXT, text: 'Hi' }, ...more });
  // Two glyphs, 60 each: a text's line is 120 wide from its box's left.
  async function sceneOf(initial: object[], layers: object[] = [{ id: 'main' }]) {
    registerFontOutlines('bars', {}, new ArrayBuffer(4), { parser: () => BARS });
    await loadTextOutlines(TEXT);
    return createScene<unknown, 'main', RectPose>({ systemLayers: layers as never, initial: initial as never });
  }
  const at = (scene: Awaited<ReturnType<typeof sceneOf>>, x: number, y = 60) => textHitAt(scene, READ, x, y)?.id ?? null;

  it("answers the text seen through the blank part of a wider text's box", async () => {
    const scene = await sceneOf([text('low', { ...RECT, x: 200, width: 120 }), text('wide', RECT)]);
    expect(at(scene, 50)).toBe('wide');
    expect(at(scene, 250)).toBe('low');
    expect(at(scene, 380)).toBeNull();
  });

  it("answers a line past its text's box", async () => {
    const scene = await sceneOf([text('t', { ...RECT, width: 40 })]);
    expect(textHitAt(scene, READ, 110, 60)).toEqual({ id: 't', caret: 2 });
    const clipped = await sceneOf([text('t', { ...RECT, width: 40 }, { data: { ...TEXT, overflow: 'clip' } })]);
    expect(at(clipped, 110)).toBeNull();
  });

  it('answers no text where an ancestor clips it, and the text under it there', async () => {
    const clip = { id: asNodeId('g'), kind: 'group', layer: 'main', clip: 'outline', pose: { ...RECT, width: 70 }, data: null };
    const scene = await sceneOf([text('low', RECT), clip, text('in', RECT, { parent: asNodeId('g') })]);
    expect(at(scene, 50)).toBe('in');
    expect(at(scene, 100)).toBe('low');
  });

  it("answers an unpickable label across its box, but not over another text's lines", async () => {
    const scene = await sceneOf([text('low', { ...RECT, x: 200, width: 120 }), text('label', RECT, { pickable: false })]);
    expect(at(scene, 50)).toBe('label');
    expect(at(scene, 380)).toBe('label');
    expect(at(scene, 250)).toBe('low');
    expect(at(scene, 380, 200)).toBeNull();
  });

  it('answers an empty text across its box', async () => {
    const scene = await sceneOf([text('t', RECT, { data: { ...TEXT, text: '' } })]);
    expect(textHitAt(scene, READ, 300, 60)).toEqual({ id: 't', caret: 0 });
  });

  it('answers text on a parallax layer where the view draws it', async () => {
    const scene = await sceneOf([text('t', RECT)], [{ id: 'main', parallax: { pan: 0 } }]);
    const camera = { x: 1000, y: 0, scale: { x: 1, y: 1 } };
    expect(textHitAt(scene, READ, 1100, 60, { camera })).toEqual({ id: 't', caret: 2 });
    expect(textHitAt(scene, READ, 100, 60, { camera })).toBeNull();
  });
});
