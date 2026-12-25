/** When the stop track samples its ramp again. */
import { expect, it, vi } from 'vitest';
import { plainSamples, type GradientPaint } from '@weasel-js/paint';
import { renderWithIcons } from '../../testing/withIcons';
import { GradientEditor } from './GradientEditor';

vi.mock('@weasel-js/paint', async (original) => {
  const paint = await original<typeof import('@weasel-js/paint')>();
  return { ...paint, plainSamples: vi.fn(paint.plainSamples) };
});

const ramp = (end = '#0000ff', width = 100): GradientPaint => ({
  kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: width, y: 0 }, interpolate: 'oklch',
  stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: end, ease: { linear: [0, 0.2, 1] } }],
});

it('samples the track again only for a ramp that draws otherwise', () => {
  const sampled = vi.mocked(plainSamples);
  const editor = (value: GradientPaint, selectedStop = 0) => <GradientEditor value={value} selectedStop={selectedStop} onChange={() => {}} />;
  const { rerender } = renderWithIcons(editor(ramp()));
  const once = sampled.mock.calls.length;
  expect(once).toBeGreaterThan(0);
  rerender(editor(ramp()));
  rerender(editor(ramp(undefined, 50), 1));
  expect(sampled).toHaveBeenCalledTimes(once);
  rerender(editor(ramp('#00ff00')));
  expect(sampled.mock.calls.length).toBeGreaterThan(once);
});
