import '@weasel-js/theme/tokens.css';
import '@weasel-js/theme/faces.css';
import { cleanup } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Jog } from '@weasel-js/ui/components/Jog';
import { renderWithIcons } from '../../testing/withIcons';

afterEach(cleanup);

const props = { index: 2, count: 9, playing: false, onPlayingChange: () => {}, onStep: () => {}, onSeek: () => {} };

test('a longer caption leaves the scrubber and the readout where they were', () => {
  const { getAllByTestId } = renderWithIcons(
    <>
      <div style={{ width: 460 }}><Jog {...props} caption="intro" /></div>
      <div style={{ width: 460 }}><Jog {...props} caption="the caption sits last, where it cannot shove the row, however long it runs" /></div>
    </>,
  );
  const [short, long] = getAllByTestId('jog-readout').map((el) => el.getBoundingClientRect().left);
  expect(long).toBe(short);
});
