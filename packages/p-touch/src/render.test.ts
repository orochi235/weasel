import { describe, expect, it, vi } from 'vitest';
import { Printers } from 'obwat';
import { labelGrid, labelRenderPlan, printableBand, renderLabel } from './render';
import { tapeForWidthMm } from './tape';

const core = vi.hoisted(() => ({
  renderSceneToPixels: vi.fn(async () => ({ width: 1, height: 1, data: new Uint8ClampedArray(4) })),
  warmRender: vi.fn(async () => {}),
}));
vi.mock('@weasel-js/core', () => core);

describe('renderLabel', () => {
  const tape = tapeForWidthMm(12)!;
  const geometry = { length: 144, tape, media: Printers.ptP710bt.media(12)!, scene: {} as never };
  const background = async (over: object) => {
    await renderLabel({ ...geometry, ...over });
    return (core.renderSceneToPixels.mock.lastCall as unknown as [{ background?: string }])[0].background;
  };

  it('draws on white when the background is left out or undefined, and on what it names otherwise', async () => {
    expect(await background({})).toBe('#ffffff');
    expect(await background({ background: undefined })).toBe('#ffffff');
    expect(await background({ background: '#ff0000' })).toBe('#ff0000');
  });
});

describe('printableBand', () => {
  it('refuses media for another cassette than the tape, naming both widths', () => {
    const tape = tapeForWidthMm(12)!;
    for (const media of [Printers.ptP710bt.media(24)!, Printers.ptP710bt.media(6)!]) {
      expect(() => printableBand(tape, media)).toThrow(RangeError);
      expect(() => labelRenderPlan({ length: 72, tape, media })).toThrow(/12mm/);
      expect(() => labelGrid({ tape, media })).toThrow(RangeError);
    }
    expect(printableBand(tape, Printers.ptP710bt.media(12)!).y).toBeGreaterThanOrEqual(0);
  });

  it('takes a status reply\'s 4mm for the 3.5mm cassette', () => {
    const tape = tapeForWidthMm(3.5)!;
    const media = { ...Printers.ptP710bt.media(3.5)!, tapeWidthMm: 4 };
    expect(() => printableBand(tape, media)).not.toThrow();
  });
});
