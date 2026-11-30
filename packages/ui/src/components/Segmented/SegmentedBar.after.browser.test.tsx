import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { SegmentedBar, type SegmentedVariant } from '@weasel-js/ui/components/Segmented';
import type { Orientation } from '@weasel-js/ui/components/Run';

// Whether the slot lands inside its segment's box, and clear of the button, is a question only real layout answers.

afterEach(cleanup);

const CASES: [SegmentedVariant, Orientation][] = [
  ['default', 'horizontal'],
  ['default', 'vertical'],
  ['minimal', 'horizontal'],
  ['minimal', 'vertical'],
  ['flat', 'horizontal'],
  ['flat', 'vertical'],
];

function renderPanel(variant: SegmentedVariant, orientation: Orientation) {
  render(
    <SegmentedBar aria-label="panel" variant={variant} orientation={orientation} value="queue" onChange={() => {}} items={[
      { value: 'queue', label: 'queue', after: (
        <SegmentedBar aria-label="queue mode" value="delve" onChange={() => {}} items={[{ value: 'delve', label: 'delve' }, { value: 'fix', label: 'fix' }]} />
      ) },
      { value: 'history', label: 'history' },
    ]} />,
  );
  const button = screen.getByRole('radio', { name: 'queue' });
  return { button, cell: button.parentElement!, slot: screen.getByRole('radiogroup', { name: 'queue mode' }) };
}

const within = (inner: DOMRect, outer: DOMRect): boolean =>
  inner.left >= outer.left - 0.5 && inner.right <= outer.right + 0.5 && inner.top >= outer.top - 0.5 && inner.bottom <= outer.bottom + 0.5;

test.each(CASES)('the slot sits inside its segment, clear of the button (%s, %s)', (variant, orientation) => {
  const { button, cell, slot } = renderPanel(variant, orientation);
  const slotBox = slot.getBoundingClientRect();
  const buttonBox = button.getBoundingClientRect();
  expect(slotBox.width).toBeGreaterThan(0);
  expect(buttonBox.width).toBeGreaterThan(0);
  expect(within(slotBox, cell.getBoundingClientRect())).toBe(true);
  expect(slotBox.left >= buttonBox.right - 0.5 || slotBox.top >= buttonBox.bottom - 0.5).toBe(true);
});

test('the segment button holds no interactive descendants', () => {
  const { button } = renderPanel('default', 'horizontal');
  expect(button.querySelectorAll('button, input, select, textarea, a[href], [tabindex], [role="radio"]')).toHaveLength(0);
});

test('a press on the slot lands on the nested bar, not the segment button', () => {
  const { button, slot } = renderPanel('default', 'horizontal');
  const fix = screen.getByRole('radio', { name: 'fix' });
  const r = fix.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  expect(hit === fix || fix.contains(hit)).toBe(true);
  expect(slot.contains(hit)).toBe(true);
  expect(button.contains(hit)).toBe(false);
});
