import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Along } from '@weasel-js/ui/components/Along';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';

afterEach(cleanup);

const ABC = ['a', 'b', 'c'].map((v) => ({ value: v, label: v.toUpperCase() }));

test.each([
  ['single', <SegmentedBar key="s" aria-label="Bar" items={ABC} value="a" onChange={() => {}} />, 'auto'],
  ['momentary', <SegmentedBar key="m" mode="momentary" aria-label="Bar" items={ABC} />, 'auto'],
  ['sweeping multiple', <SegmentedBar key="w" mode="multiple" sweep aria-label="Bar" items={ABC} value={[]} onChange={() => {}} />, 'none'],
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
