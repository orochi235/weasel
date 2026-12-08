import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { MotifFrame, stereo, tab } from '@weasel-js/ui/components/MotifFrame';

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

it.each(['top', 'right', 'bottom', 'left'] as const)('keeps no room for a %s stereo bar an untitled frame does not draw', (side) => {
  const { container } = render(
    <MotifFrame motif={stereo({ side })}>
      <p>rows</p>
    </MotifFrame>,
  );
  const body = screen.getByText('rows').parentElement!;
  expect(container.querySelector('[data-motif="stereo"]')!.childElementCount).toBe(1);
  const style = getComputedStyle(body);
  for (const edge of ['Top', 'Right', 'Bottom', 'Left'] as const) expect(style[`border${edge}Width`]).toBe('0px');
});

it('keeps a long unbroken tab title inside its colored tab', () => {
  const name = 'scene_background_layer_final_v2_copy.png';
  render(
    <div style={{ width: 200 }}>
      <MotifFrame title={name} motif={tab()}>
        x
      </MotifFrame>
    </div>,
  );
  const text = screen.getByText(name);
  expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(text.parentElement!.getBoundingClientRect().right);
});
