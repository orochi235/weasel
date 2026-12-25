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
