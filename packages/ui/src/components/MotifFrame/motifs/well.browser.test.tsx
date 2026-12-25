import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import type { CSSProperties } from 'react';
import { afterEach, expect, it } from 'vitest';
import { MotifFrame, well } from '@weasel-js/ui/components/MotifFrame';

// An element's painted opacity and the side a logical border lands on are cascade questions only a browser answers.

afterEach(cleanup);

/** The product of every opacity from `el` up to the document: what its paint is multiplied by. */
const paintedOpacity = (el: Element) => {
  let out = 1;
  for (let at: Element | null = el; at; at = at.parentElement) out *= Number(getComputedStyle(at).opacity);
  return out;
};

it('fades a well’s title text and not a control drawn in its heading', () => {
  render(
    <div style={{ '--wzl-well-title-opacity': '0.55' } as CSSProperties}>
      <MotifFrame title="Shadow" motif={well()} inline={<button type="button">On</button>}>
        x
      </MotifFrame>
    </div>,
  );
  expect(paintedOpacity(screen.getByText('Shadow'))).toBeCloseTo(0.55);
  expect(paintedOpacity(screen.getByRole('button', { name: 'On' }))).toBe(1);
});

it.each(['horizontal-tb', 'vertical-rl', 'vertical-lr'])('rules a well between its heading and its body in %s', (mode) => {
  render(
    <div style={{ writingMode: mode } as CSSProperties}>
      <MotifFrame title="Grid" motif={well({ ruled: true })}>
        <p data-testid="body">Rows</p>
      </MotifFrame>
    </div>,
  );
  const head = screen.getByText('Grid').closest('h3')!.parentElement!.parentElement!;
  const body = screen.getByTestId('body').getBoundingClientRect();
  const rect = head.getBoundingClientRect();
  const cs = getComputedStyle(head);
  // The side of the heading facing the body carries the rule.
  const facing = mode === 'horizontal-tb' ? 'Bottom' : mode === 'vertical-rl' ? 'Left' : 'Right';
  expect(cs[`border${facing}Width` as 'borderBottomWidth']).toBe('1px');
  if (mode === 'horizontal-tb') expect(rect.bottom).toBeLessThanOrEqual(body.top + 0.5);
  else if (mode === 'vertical-rl') expect(rect.left).toBeGreaterThanOrEqual(body.right - 0.5);
  else expect(rect.right).toBeLessThanOrEqual(body.left + 0.5);
});
