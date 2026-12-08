import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { MotifFrame, notch, plaque, rule, sheet, stereo, tab, well } from '@weasel-js/ui/components/MotifFrame';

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

it('sets a well’s inline control at the far end of its heading', () => {
  render(
    <div style={{ width: 400 }}>
      <MotifFrame title="Snap" motif={well()} inline={<input type="checkbox" aria-label="Snap on" />}>
        x
      </MotifFrame>
    </div>,
  );
  const heading = screen.getByRole('heading', { name: 'Snap' }).getBoundingClientRect();
  const box = screen.getByRole('checkbox').getBoundingClientRect();
  // A native checkbox keeps a few pixels of margin.
  expect(heading.right - box.right).toBeLessThan(8);
});

it('keeps a long unbroken well title clear of the controls after it', () => {
  const name = 'render.pipeline.postprocess.bloom_threshold';
  render(
    <div style={{ width: 180 }}>
      <MotifFrame title={name} motif={well()} actions={<button type="button">Remove</button>}>
        x
      </MotifFrame>
    </div>,
  );
  const title = screen.getByText(name).getBoundingClientRect();
  expect(title.right).toBeLessThanOrEqual(screen.getByRole('button', { name: 'Remove' }).getBoundingClientRect().left);
});

it.each([
  ['rule', rule],
  ['sheet', sheet],
  ['plaque', plaque],
  ['notch', notch],
] as const)('keeps a long unbroken %s title inside the frame', (_, make) => {
  const name = 'render.pipeline.postprocess.bloom_threshold';
  render(
    <div style={{ width: 180 }}>
      <MotifFrame title={name} motif={make()} actions={<button type="button">Remove</button>}>
        x
      </MotifFrame>
    </div>,
  );
  const title = screen.getByText(name).getBoundingClientRect();
  expect(title.right).toBeLessThanOrEqual(screen.getByRole('group').getBoundingClientRect().right);
  expect(title.right).toBeLessThanOrEqual(screen.getByRole('button', { name: 'Remove' }).getBoundingClientRect().left);
});
