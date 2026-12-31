import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_FONT, registerFont } from '@weasel-js/font';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { bidi } from '@weasel-js/bidi';
import type { LayoutRunsOptions } from '../measure/layoutOpts';
import { layoutRuns, type LaidOutLineBox } from '../measure/layoutRuns';
import { RUN_PLAIN } from '../testing/fontFixtures';

const LETTERS = [...'AB1אבג '].map((c) => c.codePointAt(0)!);

/** The fixture face with Hebrew letters, a space, and `amount` between every two characters. */
async function registerKerned(amount: number): Promise<void> {
  const font = {
    ...FIXTURE_FONT,
    chars: LETTERS.map((id) => ({
      id, x: 0, y: 0, width: 20, height: 28, xoffset: 0, yoffset: 4, xadvance: 20, page: 0,
    })),
    kernings: LETTERS.flatMap((first) => LETTERS.map((second) => ({ first, second, amount }))),
  };
  global.fetch = vi.fn().mockImplementation((url: string) => (url.endsWith('.json')
    ? Promise.resolve({ ok: true, json: () => Promise.resolve(font) })
    : Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob(['PNG'])) }))) as typeof fetch;
  global.createImageBitmap = vi.fn().mockResolvedValue({ width: 512, height: 512, close: vi.fn() } as unknown as ImageBitmap);
  await registerFont('inter', {}, '/f.json', '/f.png');
}

function expectTiled(line: LaidOutLineBox): void {
  const cells = [...line.cells].sort((a, b) => a.x - b.x || a.advance - b.advance);
  let at = line.x0;
  for (const c of cells) {
    expect(c.x).toBeCloseTo(at, 6);
    at = c.x + c.advance;
  }
  expect(at).toBeCloseTo(line.x1, 6);
}

const TEXTS = ['Aאב', 'אבA', 'AB אב גא BA', 'אב AB 11 בא', 'A אב ', 'א\u00adבA\u00adB', 'Aא\tבA B'];

describe('kerning on a reordered line', () => {
  beforeEach(() => { _resetFontRegistryForTests(); });

  it.each([-3, 4])('tiles its box with its cells, pairs kerned by %d', async (amount) => {
    await registerKerned(amount);
    for (const align of ['left', 'center', 'right', 'justify'] as const) for (const direction of ['ltr', 'rtl', 'auto'] as const) {
      for (const maxWidth of [Infinity, 50, 90, 130]) for (const text of TEXTS) {
        const opts: LayoutRunsOptions = { maxWidth, lineHeight: 1.2, align, direction, bidi };
        for (const line of layoutRuns([RUN_PLAIN(text)], opts).lines) expectTiled(line);
      }
    }
  });

  it('kerns the pairs that touch and none across a change of direction', async () => {
    await registerKerned(-3);
    const [line] = layoutRuns([RUN_PLAIN('ABאב')], { maxWidth: Infinity, lineHeight: 1.2, align: 'left', bidi }).lines;
    expect(line.x1 - line.x0).toBeCloseTo(4 * 20 - 2 * 3);
  });

  it('wraps by the gaps the line will take', async () => {
    await registerKerned(-3);
    // Five letters of 20 less the three gaps of 3 the line takes: none at the A before the Hebrew.
    const lines = (maxWidth: number) =>
      layoutRuns([RUN_PLAIN('A Aאב')], { lineHeight: 1.2, align: 'left', bidi, maxWidth }).lines.map((l) => l.cells.length);
    expect(lines(91)).toEqual([5]);
    expect(lines(90)).toEqual([2, 3]);
  });

  it('kerns through a soft hyphen, but not where one sits at a change of direction', async () => {
    await registerKerned(-3);
    const width = (text: string) => {
      const [line] = layoutRuns([RUN_PLAIN(text)], { maxWidth: Infinity, lineHeight: 1.2, align: 'left', bidi }).lines;
      expectTiled(line);
      return line.x1 - line.x0;
    };
    expect(width('א\u00adב')).toBeCloseTo(2 * 20 - 3);
    expect(width('A\u00adא')).toBeCloseTo(2 * 20);
  });
});
