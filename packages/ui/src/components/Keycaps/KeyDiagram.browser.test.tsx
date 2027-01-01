import '@weasel-js/theme/tokens.css';
import type { CSSProperties } from 'react';
import { afterEach, expect, it } from 'vitest';
import { cleanup } from '@testing-library/react';
import { cssColorLiteral } from '@weasel-js/paint';
import { contrastOver, parseComputedColor } from '@weasel-js/theme/testing/computedColor';
import { KeyDiagram, ansiLayout } from '@weasel-js/ui/components/Keycaps';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

afterEach(cleanup);

const keyBox = (unit: string | undefined, layout: boolean) => {
  const { container } = renderWithIcons(
    <div style={(unit ? { '--key-diagram-unit': unit } : {}) as CSSProperties}>
      {layout ? <KeyDiagram layout={ansiLayout('windows')} keys={['KeyA', 'F1']} /> : <KeyDiagram keys={['KeyA', 'F1']} />}
    </div>,
  );
  const [a, f1] = [...container.querySelectorAll('[data-code] > kbd')] as HTMLElement[];
  return { height: a!.getBoundingClientRect().height, font: parseFloat(getComputedStyle(a!).fontSize), fnFont: parseFloat(getComputedStyle(f1!).fontSize) };
};

it.each([true, false])('scales its keys and their legends with --key-diagram-unit (layout: %s)', (layout) => {
  const base = keyBox(undefined, layout);
  cleanup();
  const big = keyBox('44px', layout);
  expect(base.height).toBeCloseTo(22, 0);
  expect(big.height).toBeCloseTo(44, 0);
  expect(big.font / base.font).toBeCloseTo(2, 1);
  expect(big.fnFont / base.fnFont).toBeCloseTo(2, 1);
});

it('centers a square key over a caption wider than it', () => {
  const { container } = renderWithIcons(<KeyDiagram keys={['KeyA']} marks={{ KeyA: { caption: 'Move selection left' } }} />);
  const key = container.querySelector('[data-code="KeyA"] > kbd')!.getBoundingClientRect();
  const caption = container.querySelector('[data-code="KeyA"] > :last-child')!.getBoundingClientRect();
  expect(caption.width).toBeGreaterThan(key.width);
  expect(key.left + key.width / 2).toBeCloseTo(caption.left + caption.width / 2, 0);
});

it.each(['#1a1a40', '#f5e663', '#c53030'])('inks a held key tinted %s in an ink that reads on it', (tint) => {
  const { container } = renderWithIcons(
    <KeyDiagram keys={['KeyA']} held={new Set(['KeyA'])} marks={{ KeyA: { tint: cssColorLiteral(tint) } }} />,
  );
  const key = getComputedStyle(container.querySelector('[data-code="KeyA"] > kbd')!);
  expect(contrastOver(parseComputedColor(key.color), parseComputedColor(key.backgroundColor))).toBeGreaterThanOrEqual(4.5);
});


it('resolves a relative key unit once for the board, keys, and captions', () => {
  const { container } = renderWithIcons(
    <div style={{ fontSize: 20, '--key-diagram-unit': '1em' } as CSSProperties}>
      <KeyDiagram layout={ansiLayout('windows')} keys={['KeyA', 'KeyS']} marks={{ KeyA: { caption: 'Left' } }} />
    </div>,
  );
  const a = container.querySelector('[data-code="KeyA"] > kbd')!;
  const s = container.querySelector('[data-code="KeyS"] > kbd')!;
  expect(a.getBoundingClientRect().height).toBeCloseTo(20);
  expect(s.getBoundingClientRect().left - a.getBoundingClientRect().left).toBeCloseTo(23);
  expect(a.nextElementSibling!.getBoundingClientRect().height).toBeCloseTo(12);
  expect(parseFloat(getComputedStyle(a).paddingLeft)).toBeCloseTo(20 / 11);
});


it('keeps the supplied keyboard order inside right-to-left prose', () => {
  const { container } = renderWithIcons(
    <div dir="rtl"><KeyDiagram keys={['BracketLeft', 'End']} /></div>,
  );
  const first = container.querySelector('[data-code="BracketLeft"]')!;
  const last = container.querySelector('[data-code="End"]')!;
  expect(first.getBoundingClientRect().right).toBeLessThan(last.getBoundingClientRect().left);
});


it('preserves an explicit width in a narrow ungrouped diagram', () => {
  const { container } = renderWithIcons(
    <div style={{ width: 120 }}><KeyDiagram keys={[{ code: 'Space', width: 6 }, 'KeyA']} /></div>,
  );
  expect(container.querySelector('[data-code="Space"] > kbd')!.getBoundingClientRect().width).toBeCloseTo(6 * 25 - 3);
});
