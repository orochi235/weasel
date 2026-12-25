import { describe, expect, it } from 'vitest';
import { buttonMetrics, buttonParts, measureButton } from './button';
import { exactly, UNBOUNDED, type MeasureEnv } from './measure';

/** A theme with round numbers and text 6px a character, ascent 10, descent 2. */
const TOKENS: Record<string, string> = {
  '--wzl-control-h': '28px', '--wzl-control-h-sm': '22px', '--wzl-control-h-xs': '18px',
  '--wzl-space-2': '4px', '--wzl-space-3': '6px', '--wzl-space-4': '8px', '--wzl-space-6': '12px',
  '--wzl-font-size': '12px', '--wzl-font-size-sm': '11px', '--wzl-font-weight-medium': '500',
};
const env = (extra: Record<string, string> = {}): MeasureEnv => ({
  token: (n) => extra[n] ?? TOKENS[n],
  text: (t) => ({ width: t.length * 6, ascent: 10, descent: 2 }),
});

describe('buttonParts', () => {
  it('includes numeric zero and omits boolean decorations', () => {
    expect(buttonParts({ leadingIcon: 0, label: 'Go', trailingIcon: true })).toEqual(['leading', 'label']);
    expect(buttonParts({ leadingIcon: false, label: 'Go', trailingIcon: 0 })).toEqual(['label', 'trailing']);
  });

  it('orders a spinner over the leading icon, then the label and trailing icon', () => {
    expect(buttonParts({ label: 'Go', leadingIcon: 'a', trailingIcon: 'b' })).toEqual(['leading', 'label', 'trailing']);
    expect(buttonParts({ label: 'Go', leadingIcon: 'a', loading: true })).toEqual(['spinner', 'label']);
    expect(buttonParts({ iconOnly: true, icon: 'a' })).toEqual(['icon']);
    expect(buttonParts({ iconOnly: true, icon: 'a', loading: true })).toEqual(['spinner']);
    expect(buttonParts({})).toEqual([]);
  });
});

describe('measureButton', () => {
  it('sizes a labeled button to its text plus padding, at the control height', () => {
    const m = measureButton({ label: 'Save' }, UNBOUNDED, env());
    expect([m.width, m.height]).toEqual([24 + 24, 28]);
    expect(m.layout.parts).toEqual([{ part: 'label', rect: { x: 12, y: 8, width: 24, height: 12 } }]);
    // Line box 12 tall at y 8; the 12px face sits in it with no half-leading: 8 + 0 + 10.
    expect(m.baseline).toBe(18);
  });

  it('carries the label text it measured, its white space collapsed, across runs too', () => {
    expect(measureButton({ label: '  Save   copy ' }, UNBOUNDED, env()).layout.labelText).toBe('Save copy');
    expect(measureButton({ label: 'Save copy', runs: [{ text: 'Save  ' }, { text: ' copy', weight: ['bolder'] }] }, UNBOUNDED, env()).layout.labelText).toBe('Save copy');
    expect(measureButton({ iconOnly: true, icon: 'x' }, UNBOUNDED, env()).layout.labelText).toBe('');
  });

  it('adds icons and gaps, and reads the small size and the pad override', () => {
    const m = measureButton({ label: 'Go', size: 'sm', leadingIcon: 'x' }, UNBOUNDED, env({ '--wzl-button-pad-x': '4px' }));
    expect([m.width, m.height]).toEqual([12 + 6 + 12 + 8, 22]);
    expect(m.layout.parts.map((p) => p.rect.x)).toEqual([4, 22]);
  });

  it('reads the xs size: its height, tight padding, the small type and a 12px glyph', () => {
    const m = measureButton({ label: 'Go', size: 'xs', leadingIcon: 'x' }, UNBOUNDED, env());
    expect([m.width, m.height]).toEqual([12 + 6 + 12 + 8, 18]);
    expect(m.layout.metrics.font.size).toBe(11);
    expect(measureButton({ iconOnly: true, icon: 'x', size: 'xs' }, UNBOUNDED, env()).width).toBe(18);
  });

  it('takes its height from --wzl-button-h at any size, square when icon-only', () => {
    const tall = env({ '--wzl-button-h': '30px' });
    expect(measureButton({ label: 'Go', size: 'xs' }, UNBOUNDED, tall).height).toBe(30);
    expect(measureButton({ iconOnly: true, icon: 'x', size: 'sm' }, UNBOUNDED, tall).width).toBe(30);
  });

  it('is square when icon-only', () => {
    const m = measureButton({ iconOnly: true, icon: 'x' }, UNBOUNDED, env());
    expect([m.width, m.height]).toEqual([28, 28]);
    expect(m.layout.parts[0]!.rect).toEqual({ x: 7, y: 7, width: 14, height: 14 });
    expect(m.baseline).toBe(28);
  });

  it('stays square when only height is capped', () => {
    const m = measureButton({ iconOnly: true }, { ...UNBOUNDED, maxHeight: 20 }, env());
    expect([m.width, m.height]).toEqual([20, 20]);
  });

  it('centers its parts in a wider box and gives up label width in a narrower one', () => {
    const wide = measureButton({ label: 'Save' }, exactly(100, 28), env());
    expect(wide.layout.parts[0]!.rect.x).toBe(38);
    const narrow = measureButton({ label: 'Save' }, exactly(30, 28), env());
    expect(narrow.layout.parts[0]!.rect).toMatchObject({ x: 12, width: 6 });
  });
});

describe('buttonMetrics', () => {
  it('reads a keyword font weight as the weight CSS draws', () => {
    expect(buttonMetrics(env({ '--wzl-button-font-weight': 'bold' })).font.weight).toBe(700);
    expect(buttonMetrics(env({ '--wzl-font-weight-medium': 'normal' })).font.weight).toBe(400);
  });
});

describe('a label set in runs', () => {
  /** Text 6px a character at weight 500 or less, 7px at 600 or more, and 1px more when italic. */
  const fonted = (): MeasureEnv => ({
    ...env(),
    text: (t, font) => ({ width: t.length * ((font.weight ?? 400) >= 600 ? 7 : 6) + (font.style === 'italic' ? 1 : 0), ascent: 10, descent: 2 }),
  });
  const width = (face: Parameters<typeof measureButton>[0]) => measureButton(face, UNBOUNDED, fonted()).layout.parts[0]!.rect.width;

  it('measures a run made bolder in the weight CSS steps it to from the button\'s', () => {
    // The button is 500; bolder from 500 is 700.
    expect(width({ label: 'Save all', runs: [{ text: 'Save ' }, { text: 'all', weight: ['bolder'] }] })).toBe(5 * 6 + 3 * 7);
    expect(width({ label: 'Save', runs: [{ text: 'Save', weight: [300, 'bolder'] }] })).toBe(4 * 6);
    expect(width({ label: 'Save', runs: [{ text: 'Save', weight: ['lighter'] }] })).toBe(4 * 6);
    expect(width({ label: 'Go', runs: [{ text: 'Go', italic: true }] })).toBe(2 * 6 + 1);
  });

  it('collapses whitespace across the joined runs, not within each', () => {
    const runs = [{ text: '  Save  ' }, { text: '  all ', weight: ['bolder' as const] }];
    expect(width({ label: '  Save    all ', runs })).toBe(5 * 6 + 3 * 7);
  });

  it('measures a face without runs exactly as before', () => {
    expect(measureButton({ label: 'Save' }, UNBOUNDED, fonted())).toEqual(measureButton({ label: 'Save' }, UNBOUNDED, env()));
  });

  it('takes a label width the target gives in place of its text\'s', () => {
    expect(width({ label: 'Save', labelWidth: 50 })).toBe(50);
  });
});
