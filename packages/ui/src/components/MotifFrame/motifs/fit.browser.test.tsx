import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { MotifFrame, stereo } from '@weasel-js/ui/components/MotifFrame';

// Whether a heading's parts fit the frame they sit in is layout, which only a browser has.

afterEach(cleanup);

const LONG = 'A title far longer than the narrow frame it labels';

it('clips a long title along a top stereo bar inside the frame', () => {
  render(
    <div style={{ width: 240 }}>
      <MotifFrame title={LONG} motif={stereo({ side: 'top' })}>
        x
      </MotifFrame>
    </div>,
  );
  const frame = screen.getByRole('group').getBoundingClientRect();
  const label = screen.getByText(LONG).getBoundingClientRect();
  expect(label.right).toBeLessThanOrEqual(frame.right);
  expect(frame.width).toBeLessThanOrEqual(240);
});
