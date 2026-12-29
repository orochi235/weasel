import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/fonts.css';
import { cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Transport, type TransportProps } from '@weasel-js/ui/components/Transport';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

// A transport sized to its content beside a greedy scrub bar, as astv's labs
// lay it out: whatever the readouts gain, the transport gains, and the bar loses.

afterEach(cleanup);

const base: TransportProps = {
  playing: false,
  loop: false,
  rate: 1,
  playhead: 9990,
  duration: 12000,
  onPlayingChange: () => {},
  onLoopChange: () => {},
  onRateChange: () => {},
};

async function widthAt(props: Partial<TransportProps>): Promise<number> {
  const { container, unmount } = renderWithIcons(
    <div style={{ display: 'flex', width: 900 }}>
      <div style={{ flex: 1 }} />
      <div style={{ flex: 'none' }}>
        <Transport {...base} {...props} />
      </div>
    </div>,
  );
  await document.fonts.ready;
  const w = (container.firstElementChild!.lastElementChild as HTMLElement).getBoundingClientRect().width;
  unmount();
  return w;
}

test('the transport keeps its width as the playhead gains a digit', async () => {
  expect(await widthAt({ playhead: 10000 })).toBe(await widthAt({ playhead: 9990 }));
});

test('the time readout keeps the widest cue it has displayed across duration changes', async () => {
  const formatTime = ({ playhead, duration }: { playhead: number; duration: number }) =>
    playhead === 17 ? 'A cue between the sampled positions' : `${playhead} / ${duration}`;
  const { getByTestId, rerender } = renderWithIcons(<Transport {...base} playhead={17} formatTime={formatTime} />);
  await document.fonts.ready;
  const width = () => getByTestId('timeline-time').parentElement!.getBoundingClientRect().width;
  const cueWidth = width();
  for (let i = 0; i < 8; i++) {
    rerender(<Transport {...base} playhead={0} duration={2003 + i * 11} formatTime={formatTime} />);
    expect(width()).toBe(cueWidth);
  }
});

test('the scrub bar takes the slack of a transport given room', async () => {
  const { getByRole } = renderWithIcons(
    <div style={{ width: 900 }}>
      <Transport {...base} onSeek={() => {}} onReverseChange={() => {}} />
    </div>,
  );
  await document.fonts.ready;
  const transport = getByRole('switch', { name: 'Reverse' }).parentElement as HTMLElement;
  const thumb = getByRole('slider', { name: 'Position' });
  const scrub = [...transport.children].find((el) => el.contains(thumb)) as HTMLElement;
  expect(scrub.getBoundingClientRect().width).toBeGreaterThan(300);
});

test('the transport keeps its width across rates of different lengths', async () => {
  const at1 = await widthAt({ rate: 1 });
  for (const rate of [0.25, 0.5, 2, 4]) expect(await widthAt({ rate })).toBe(at1);
});
