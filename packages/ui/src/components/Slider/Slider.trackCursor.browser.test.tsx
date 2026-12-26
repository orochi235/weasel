import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Along } from '@weasel-js/ui/components/Along';
import { Slider, type SliderProps, type Thumb } from '@weasel-js/ui/components/Slider';

// The track's cursor says whether a press on it does anything.

afterEach(cleanup);

const STOPS = [0, 0.5, 1];
const one = [{ value: 0.2 }];
const two = [{ value: 0.2 }, { value: 0.8 }];

function cursorOf(props: Partial<SliderProps<Thumb>>, curved = false) {
  const slider = <Slider min={0} max={1} thumbs={one} onInput={() => {}} {...props} />;
  const { container } = render(
    <div style={{ position: 'relative', width: 240, height: 240 }}>
      {curved ? <Along arc={{ start: 0, end: 180, inset: 16 }}>{slider}</Along> : slider}
    </div>,
  );
  const track = container.querySelector(curved ? '[data-slider-band]' : '[data-slider-track]')!;
  return getComputedStyle(track).cursor;
}

test.each([
  ['a lone thumb, which a press brings', {}, 'crosshair'],
  ['two thumbs with no track click', { thumbs: two }, 'default'],
  ['two thumbs moved to the nearest', { thumbs: two, trackClick: 'move-nearest' as const }, 'crosshair'],
  ['two thumbs and onAddThumb', { thumbs: two, onAddThumb: (value: number) => ({ value }) }, 'crosshair'],
  ['strict stops, a lone thumb', { snap: 'strict' as const, stops: STOPS }, 'pointer'],
  ['strict stops with no track click', { snap: 'strict' as const, stops: STOPS, trackClick: 'none' as const }, 'default'],
  ['no edit callbacks', { onInput: undefined }, 'default'],
])('a straight track with %s shows %s', (_, props, cursor) => {
  expect(cursorOf(props)).toBe(cursor);
});

test.each([
  ['strict stops, a lone thumb', { snap: 'strict' as const, stops: STOPS }, 'pointer'],
  ['strict stops with no track click', { snap: 'strict' as const, stops: STOPS, trackClick: 'none' as const }, 'default'],
])('a curved band with %s shows %s', (_, props, cursor) => {
  expect(cursorOf(props, true)).toBe(cursor);
});

test('a caller\'s track cursor still wins on a track that takes no press', () => {
  const { container } = render(
    <div style={{ ['--rp-track-cursor' as string]: 'cell' }}>
      <Slider min={0} max={1} thumbs={two} onInput={() => {}} />
    </div>,
  );
  expect(getComputedStyle(container.querySelector('[data-slider-track]')!).cursor).toBe('cell');
});
