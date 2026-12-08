import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import type { Track } from '@weasel-js/animator';
import { Timeline, type TimelineProps } from '@weasel-js/ui/components/Timeline';
import { Graph } from './Timeline.stories';

afterEach(cleanup);

const tracks = [
  { kind: 'sampled', label: 'x', keys: [{ t: 0, value: 0 }, { t: 900, value: 1 }, { t: 1500, value: 2 }], onTick: () => {} },
  { kind: 'timeline', label: 'n', at: 600, timeline: { duration: 1000, tracks: [] } },
] as unknown as Track[];

test('marks before the window start leave the label column to its labels', () => {
  const { getAllByTestId, getByTestId } = render(
    <div style={{ width: 600 }}>
      <Timeline tracks={tracks} duration={2000} playhead={0} window={{ from: 1000, to: 2000 }} onChange={() => {}} onSeek={() => {}} />
    </div>,
  );
  const early = getAllByTestId('timeline-key')[1]!.getBoundingClientRect();
  const track = getAllByTestId('timeline-lane-track')[0]!.getBoundingClientRect();
  expect(early.right).toBeLessThan(track.left);
  const atKey = document.elementFromPoint(early.left + early.width / 2, early.top + early.height / 2);
  expect(atKey?.closest('[data-keyframe-index], [data-segment-index]')).toBeNull();

  const bar = getByTestId('timeline-nested').getBoundingClientRect();
  const nestedTrack = getAllByTestId('timeline-lane-track')[1]!.getBoundingClientRect();
  const atDisclosure = document.elementFromPoint(nestedTrack.left - 30, bar.top + bar.height / 2);
  expect(atDisclosure?.closest('[data-testid="timeline-nested"]')).toBeNull();
});

test('lanes that scroll keep their tracks as wide as the ruler', () => {
  // The suite hides scrollbars everywhere; this test needs one that takes width.
  const hide = [...document.querySelectorAll('style')].find((el) => el.textContent?.includes('scrollbar-width: none'));
  if (hide) hide.disabled = true;
  try {
    const many = Array.from({ length: 40 }, (_, i) => (
      { kind: 'sampled', label: `x${i}`, keys: [{ t: 0, value: 0 }, { t: 1000, value: 1 }], onTick: () => {} }
    )) as unknown as Track[];
    const { getAllByTestId, getByTestId } = render(
      <div style={{ width: 600, height: 200, display: 'flex', flexDirection: 'column' }}>
        <Timeline tracks={many} duration={1000} playhead={0} onChange={() => {}} onSeek={() => {}} />
      </div>,
    );
    const ruler = getByTestId('timeline-ruler').getBoundingClientRect();
    const track = getAllByTestId('timeline-lane-track')[0]!.getBoundingClientRect();
    expect(track.right).toBeCloseTo(ruler.right, 0);
  } finally {
    if (hide) hide.disabled = false;
  }
});

test.each([{ readOnly: true }, { disabled: true }])('held %o, the ruler does not show a scrub cursor', (held) => {
  const { getByTestId } = render(
    <Timeline tracks={tracks} duration={2000} playhead={0} onChange={() => {}} onSeek={() => {}} {...held} />,
  );
  expect(getComputedStyle(getByTestId('timeline-ruler')).cursor).toBe('default');
});

test("a graph lane's value labels sit inside the track's clip, in the label column", async () => {
  const { getAllByTestId } = render(
    <div style={{ width: 600 }}>
      <Timeline tracks={tracks} duration={2000} playhead={0} mode="graph" onChange={() => {}} onSeek={() => {}} />
    </div>,
  );
  const track = getAllByTestId('timeline-lane-track')[0]!;
  const labels = await vi.waitFor(() => {
    const found = [...track.querySelectorAll('[data-plot-element="tick-label"][data-axis="y"]')];
    expect(found.length).toBeGreaterThan(0);
    return found;
  });
  const edge = track.getBoundingClientRect().left;
  const margin = parseFloat(getComputedStyle(track).overflowClipMargin);
  for (const label of labels) {
    const box = label.getBoundingClientRect();
    expect(box.right).toBeLessThan(edge);
    expect(box.left).toBeGreaterThanOrEqual(edge - margin);
  }
});

test('a deeply nested row keeps its track lined up with the ruler', async () => {
  let deep = { kind: 'sampled', label: 'leaf', keys: [{ t: 0, value: 0 }], onTick: () => {} } as unknown as Track;
  for (let i = 0; i < 8; i++) deep = { kind: 'timeline', label: `n${i}`, at: 0, timeline: { duration: 1000, tracks: [deep] } } as unknown as Track;
  const { getAllByTestId, getByTestId } = render(
    <div style={{ width: 600 }}>
      <Timeline tracks={[deep]} duration={1000} playhead={0} onChange={() => {}} onSeek={() => {}} />
    </div>,
  );
  for (let open = 0; open < 8; open++) {
    await vi.waitFor(() => expect(getAllByTestId('timeline-disclosure')).toHaveLength(open + 1));
    getAllByTestId('timeline-disclosure')[open]!.click();
  }
  await vi.waitFor(() => expect(getAllByTestId('timeline-lane-track')).toHaveLength(9));
  const ruler = getByTestId('timeline-ruler').getBoundingClientRect();
  for (const track of getAllByTestId('timeline-lane-track')) {
    expect(track.getBoundingClientRect().left).toBeCloseTo(ruler.left, 0);
  }
});

test('a key at the end of the window draws whole, focus ring included, inside the lanes', () => {
  const { getAllByTestId } = render(
    <div style={{ width: 600 }}>
      <Timeline tracks={tracks} duration={1500} playhead={0} onChange={() => {}} onSeek={() => {}} />
    </div>,
  );
  const key = getAllByTestId('timeline-key')[2]!;
  // The focus ring's 2px outline and its 1px offset.
  const ring = 3;
  const lanes = key.closest('[data-lane-key]')!.parentElement!;
  const scrollportRight = lanes.getBoundingClientRect().left + lanes.clientLeft + lanes.clientWidth;
  expect(key.getBoundingClientRect().right + ring).toBeLessThanOrEqual(scrollportRight);
});

test("the Graph story's timeline fits its fixed-height frame and scrolls its lanes", () => {
  const { getByTestId } = render(<>{Graph.render!(Graph.args as TimelineProps, {} as never)}</>);
  const root = getByTestId('timeline-root');
  const frame = root.parentElement!.getBoundingClientRect();
  expect(root.getBoundingClientRect().bottom).toBeLessThanOrEqual(frame.bottom + 0.5);
  const lanes = root.querySelector('[data-lane-key]')!.parentElement!;
  expect(lanes.scrollHeight).toBeGreaterThan(lanes.clientHeight);
});

test("a playhead stopped at the window's end stays drawn inside the ruler", () => {
  const { getByTestId } = render(
    <div style={{ width: 600 }}>
      <Timeline tracks={tracks} duration={1000} playhead={1000} onChange={() => {}} onSeek={() => {}} />
    </div>,
  );
  const ruler = getByTestId('timeline-ruler').getBoundingClientRect();
  const head = getByTestId('timeline-playhead').getBoundingClientRect();
  expect(head.width).toBeGreaterThan(0);
  expect(head.right).toBeLessThanOrEqual(ruler.right);
  expect(head.left).toBeGreaterThanOrEqual(ruler.left);
});

test('a touch scrub on the ruler and a touch drag on a key are never taken for a pan', () => {
  const { getByTestId, getAllByTestId } = render(
    <Timeline tracks={tracks} duration={2000} playhead={0} onChange={() => {}} onSeek={() => {}} />,
  );
  expect(getComputedStyle(getByTestId('timeline-ruler')).touchAction).toBe('pan-y');
  expect(getComputedStyle(getAllByTestId('timeline-key')[0]!).touchAction).toBe('none');
});
