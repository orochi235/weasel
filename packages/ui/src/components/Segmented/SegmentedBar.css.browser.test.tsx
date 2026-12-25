import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Along } from '@weasel-js/ui/components/Along';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import seg from './segmentedControl.module.css';

afterEach(cleanup);

const ABC = ['a', 'b', 'c'].map((v) => ({ value: v, label: v.toUpperCase() }));

test.each([
  ['single', <SegmentedBar key="s" aria-label="Bar" items={ABC} value="a" onChange={() => {}} />, 'auto'],
  ['momentary', <SegmentedBar key="m" mode="momentary" aria-label="Bar" items={ABC} />, 'auto'],
  ['sweeping multiple', <SegmentedBar key="w" mode="multiple" sweep aria-label="Bar" items={ABC} value={[]} onChange={() => {}} />, 'none'],
  ['disabled sweeping multiple', <SegmentedBar key="d" mode="multiple" sweep disabled aria-label="Bar" items={ABC} value={[]} onChange={() => {}} />, 'auto'],
  ['read-only sweeping multiple', <SegmentedBar key="r" mode="multiple" sweep readOnly aria-label="Bar" items={ABC} value={[]} onChange={() => {}} />, 'auto'],
])('a straight %s bar leaves touch panning to the page unless it sweeps', (_, bar, action) => {
  render(bar);
  expect(getComputedStyle(screen.getByLabelText('Bar')).touchAction).toBe(action);
});

test('a sweeping curved bar whose segments fit its run keeps a touch drag across them', () => {
  render(
    <div style={{ position: 'relative', width: 280, height: 280 }}>
      <Along arc={{ at: 0, span: '180deg', direction: 'cw' }}>
        <SegmentedBar mode="multiple" sweep aria-label="Bar" items={ABC} value={[]} onChange={() => {}} />
      </Along>
    </div>,
  );
  for (const b of screen.getAllByRole('button')) expect(getComputedStyle(b).touchAction).toBe('none');
});

/** What a segment's variant paints. */
const look = (el: Element) => {
  const cs = getComputedStyle(el);
  return [cs.backgroundImage, cs.backgroundColor, cs.boxShadow, cs.borderTopWidth, cs.borderTopLeftRadius, cs.color, cs.paddingLeft].join(' | ');
};

test.each(['minimal', 'flat'] as const)('a default bar in a %s bar\'s slot draws as it does alone', (variant) => {
  const inner = (label: string) => <SegmentedBar aria-label={label} size="sm" items={ABC} value="a" onChange={() => {}} />;
  render(
    <>
      <SegmentedBar mode="multiple" variant={variant} aria-label="Outer" items={[{ value: 'x', label: 'X', after: inner('Inner') }]} value={[]} onChange={() => {}} />
      {inner('Alone')}
    </>,
  );
  const nested = screen.getByRole('radiogroup', { name: 'Inner' }).querySelectorAll('[role="radio"]');
  const alone = screen.getByRole('radiogroup', { name: 'Alone' }).querySelectorAll('[role="radio"]');
  for (const [i, seg] of [...nested].entries()) expect(look(seg), ABC[i]?.value).toBe(look(alone[i]!));
});

function Glyph() {
  return (
    <svg width={14} height={14} viewBox="0 0 14 14" aria-hidden>
      <rect width={14} height={14} />
    </svg>
  );
}

test('an icon segment keeps its compact padding once a slot makes the row cells', () => {
  render(
    <SegmentedBar<string> mode="multiple" aria-label="Align" value={[]} onChange={() => {}}
      items={[{ value: 'l', ariaLabel: 'L', label: <Glyph />, after: <span>1</span> }, { value: 'r', ariaLabel: 'R', label: <Glyph /> }]} />,
  );
  for (const b of screen.getAllByRole('button')) {
    expect(b.getBoundingClientRect().width - b.querySelector('svg')!.getBoundingClientRect().width).toBeCloseTo(10, 0);
  }
});

test('a minimal bar takes its height prop', () => {
  render(<SegmentedBar variant="minimal" aria-label="Bar" height={32} items={ABC} value="a" onChange={() => {}} />);
  expect(screen.getByRole('radiogroup').getBoundingClientRect().height).toBe(32);
});

/** This file's forced-colors rules, applied as if forced colors were on. */
function forceColors(): () => void {
  const rules: string[] = [];
  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      if (rule instanceof CSSMediaRule && rule.conditionText.includes('forced-colors') && rule.cssText.includes(seg.segmentSelected!)) {
        for (const inner of rule.cssRules) rules.push(inner.cssText);
      }
    }
  }
  const style = document.createElement('style');
  style.textContent = rules.join('\n');
  document.head.append(style);
  return () => style.remove();
}

test.each(['default', 'minimal', 'flat'] as const)('a selected segment of a %s bar is Highlight under forced colors', (variant) => {
  const unforce = forceColors();
  try {
    render(
      <>
        <SegmentedBar variant={variant} aria-label="Bar" items={ABC} value="a" onChange={() => {}} />
        <span data-testid="probe" style={{ background: 'Highlight', color: 'HighlightText' }} />
      </>,
    );
    const probe = getComputedStyle(screen.getByTestId('probe'));
    const on = getComputedStyle(screen.getByRole('radio', { checked: true }));
    expect(on.backgroundColor).toBe(probe.backgroundColor);
    expect(on.color).toBe(probe.color);
  } finally {
    unforce();
  }
});

test('a disabled segment past a scrolled curved row\'s end is hidden', async () => {
  render(
    <div style={{ position: 'relative', width: 280, height: 280 }}>
      <Along arc={{ at: 0, span: '40deg', direction: 'cw' }}>
        <SegmentedBar disabled aria-label="Bar" items={['Left', 'Center', 'Right', 'Justify'].map((w) => ({ value: w, label: w }))} value="Left" onChange={() => {}} />
      </Along>
    </div>,
  );
  for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(r));
  const past = [...screen.getAllByRole('radio')].filter((b) => b.getAttribute('data-clipped') === 'past');
  expect(past.length).toBeGreaterThan(0);
  for (const b of past) expect(getComputedStyle(b).opacity).toBe('0');
});

test('a bar in a slot keeps its own size\'s height under an outer bar\'s height', () => {
  const inner = (label: string) => <SegmentedBar aria-label={label} size="sm" items={ABC} value="a" onChange={() => {}} />;
  render(
    <>
      <SegmentedBar mode="multiple" height={40} aria-label="Outer" items={[{ value: 'x', label: 'X', after: inner('Inner') }]} value={[]} onChange={() => {}} />
      {inner('Alone')}
    </>,
  );
  const height = (name: string) => screen.getByRole('radiogroup', { name }).getBoundingClientRect().height;
  expect(height('Inner')).toBe(height('Alone'));
});
