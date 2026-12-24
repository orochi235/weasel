import { describe, expect, it, vi } from 'vitest';

const LINES = 2_000_000;

vi.mock('@weasel-js/text', async (importOriginal) => {
  const text = await importOriginal<typeof import('@weasel-js/text')>();
  return {
    ...text,
    layoutRuns: (...args: Parameters<typeof text.layoutRuns>) => {
      const out = text.layoutRuns(...args);
      const line = out.lines[0];
      return { ...out, lines: Array.from({ length: LINES }, (_, i) => ({ ...line, glyphs: [], x0: i === LINES - 1 ? -7 : 0 })) };
    },
  };
});

const { textCommandFromRuns } = await import('./textCommand');

describe('textCommandFromRuns with a bounds paint over very many lines', () => {
  it('finds the leftmost line without spreading every line into one call', () => {
    const grad = {
      kind: 'linear-gradient' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }], units: 'bounds' as const,
    };
    const cmd = textCommandFromRuns(10, 0, [{ text: 'x' }], undefined, undefined, undefined, undefined, { fill: { paint: grad } });
    expect(cmd.kind === 'text' && cmd.runs[0].fill?.paint).toMatchObject({ from: { x: 3 } });
  });
});
