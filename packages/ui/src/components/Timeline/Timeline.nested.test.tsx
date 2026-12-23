import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import type { SampledTrack, Track } from '@weasel-js/animator';
import { renderWithIcons } from '../../testing/withIcons';
import { Timeline } from './Timeline';

beforeAll(() => {
  Element.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { x: 0, y: 0, top: 0, left: 0, right: 500, bottom: 20, width: 500, height: 20, toJSON: () => {} } as DOMRect;
  };
});

const tracks = (): Track[] => ([
  { kind: 'sampled', label: 'x', keys: [{ t: 0, value: 0 }, { t: 500, value: 10 }], onTick: () => {} },
] as Track[]);

const base = { duration: 1000, playhead: 0, onSeek: () => {}, selection: { trackPath: [0], keyIndex: 1 } };
const times = (tell: ReturnType<typeof vi.fn<(next: Track[]) => void>>) => tell.mock.calls.map(([next]) => (next[0] as SampledTrack<number>).keys.map((k) => k.t));

/** A timeline whose key editor holds another of the same tracks, each with its second key selected. */
function nested(readOnly = false) {
  const [outer, inner] = [vi.fn<(next: Track[]) => void>(), vi.fn<(next: Track[]) => void>()];
  renderWithIcons(
    <Timeline {...base} tracks={tracks()} onChange={outer} renderKeyEditor={() => <Timeline {...base} tracks={tracks()} onChange={inner} readOnly={readOnly} />} />,
  );
  const [outerRoot, innerRoot] = screen.getAllByTestId('timeline-root');
  const innerKey = within(innerRoot!).getAllByTestId('timeline-key')[1]!;
  const outerKey = within(outerRoot!).getAllByTestId('timeline-key').filter((k) => !innerRoot!.contains(k))[1]!;
  return { outer, inner, outerKey, innerKey };
}

describe('a timeline in another’s key editor, of the same tracks', () => {
  it('steps and deletes a key only in the timeline it is pressed in', () => {
    const { outer, inner, outerKey, innerKey } = nested();
    fireEvent.keyDown(innerKey, { key: 'ArrowRight' });
    fireEvent.keyDown(innerKey, { key: 'Delete' });
    expect(times(inner)).toEqual([[0, 510], [0]]);
    expect(outer).not.toHaveBeenCalled();
    inner.mockClear();
    fireEvent.keyDown(outerKey, { key: 'Delete' });
    expect(times(outer)).toEqual([[0]]);
    expect(inner).not.toHaveBeenCalled();
  });

  it('deletes no outer key for a press in an inner timeline that refuses it', () => {
    const { outer, inner, innerKey } = nested(true);
    fireEvent.keyDown(innerKey, { key: 'Delete' });
    expect(inner).not.toHaveBeenCalled();
    expect(outer).not.toHaveBeenCalled();
  });

  it('drags a key only in the timeline it is pressed in', () => {
    const { outer, inner, innerKey } = nested();
    fireEvent.pointerDown(innerKey, { clientX: 250, clientY: 10, button: 0, buttons: 1, pointerId: 1 });
    fireEvent.pointerMove(document, { clientX: 300, clientY: 10, buttons: 1, pointerId: 1 });
    fireEvent.pointerUp(document, { clientX: 300, clientY: 10, buttons: 0, pointerId: 1 });
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
  });
});

describe('the keys and events at the ends of a nested run', () => {
  const inside = (times: number[]) => [
    { kind: 'sampled', label: 'o', keys: times.map((t) => ({ t, value: t })), onTick: () => {} },
    { kind: 'event', label: 'e', events: times.map((t) => ({ t, fire: () => {} })) },
  ];
  const clip = (track: object, times: number[]): Track =>
    ({ kind: 'timeline', label: 'n', at: 0, ...track, timeline: { duration: 1000, tracks: inside(times) } }) as unknown as Track;

  /** The ruler times of each lane's marks drawn as never played, with every nested row open. */
  function past(track: Track, mode: 'dope' | 'graph'): (string | null)[][] {
    renderWithIcons(<Timeline {...base} selection={null} mode={mode} tracks={[track]} onChange={() => {}} />);
    for (let shut; (shut = screen.queryAllByTestId('timeline-disclosure').find((d) => d.getAttribute('aria-expanded') === 'false'));) fireEvent.click(shut);
    return screen.getAllByTestId('timeline-lane-track').slice(-2).map((lane) =>
      [...lane.querySelectorAll('[data-keyframe-index]')].map((k) => k.getAttribute('data-past')));
  }

  describe.each(['dope', 'graph'] as const)('in %s mode', (mode) => {
    it('marks one on a window\'s out point past, and one on its in point playable', () => {
      const marks = [null, null, 'true'];
      expect(past(clip({ window: [100, 500] }, [100, 300, 500]), mode)).toEqual([marks, marks]);
    });

    it('keeps one on the run\'s own end playable', () => {
      expect(past(clip({}, [0, 1000]), mode)).toEqual([[null, null], [null, null]]);
    });

    it('marks one past where the window closes as the run ends', () => {
      expect(past(clip({ window: [0, 1000] }, [0, 1000]), mode)).toEqual([[null, 'true'], [null, 'true']]);
    });

    it('marks the out point under a timeline played backward, at the low end of the ruler', () => {
      const outer = {
        kind: 'timeline', label: 'out', at: 0, rate: -1,
        timeline: { duration: 1000, tracks: [clip({ window: [100, 500] }, [100, 300, 500])] },
      } as unknown as Track;
      const marks = [null, null, 'true'];
      expect(past(outer, mode)).toEqual([marks, marks]);
    });
  });
});
