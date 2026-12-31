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
      <Timeline tracks={tracks} duration={2000} playhead={0} window={{ from: 920, to: 2000 }} onChange={() => {}} onSeek={() => {}} />
    </div>,
  );
  const key = getAllByTestId('timeline-key')[1]!;
  expect(getComputedStyle(key).opacity).toBe('0');
  const early = key.getBoundingClientRect();
  const track = getAllByTestId('timeline-lane-track')[0]!.getBoundingClientRect();
  expect(early.right).toBeLessThan(track.left);
  const atKey = document.elementFromPoint(early.left + early.width / 2, early.top + early.height / 2);
  expect(atKey?.closest('[data-keyframe-index], [data-segment-index]')).toBeNull();

  const bar = getByTestId('timeline-nested').getBoundingClientRect();
  const nestedTrack = getAllByTestId('timeline-lane-track')[1]!.getBoundingClientRect();
  const atDisclosure = document.elementFromPoint(nestedTrack.left - 30, bar.top + bar.height / 2);
  expect(atDisclosure?.closest('[data-testid="timeline-nested"]')).toBeNull();
});

test('a graph lane draws nothing of its curve over the label column, and keeps a key at the window edge whole', async () => {
  const near = [
    { kind: 'sampled', label: 'x', keys: [{ t: 980, value: 1 }, { t: 1000, value: 0 }, { t: 1500, value: 2 }], onTick: () => {} },
  ] as unknown as Track[];
  const { getByTestId } = render(
    <div style={{ width: 600 }}>
      <Timeline
        tracks={near} duration={2000} playhead={0} mode="graph" window={{ from: 1000, to: 2000 }} onChange={() => {}} onSeek={() => {}}
      />
    </div>,
  );
  const track = getByTestId('timeline-lane-track');
  const keys = await vi.waitFor(() => {
    const found = [...track.querySelectorAll('[data-keyframe-index]')];
    expect(found).toHaveLength(3);
    return found.map((k) => k.getBoundingClientRect());
  });
  const box = track.getBoundingClientRect();
  expect(keys[0]!.right).toBeGreaterThan(box.left - 32);
  const drawnAt = (x: number, y: number) =>
    document.elementFromPoint(x, y)?.closest('[data-keyframe-index], [data-curve-element], [data-segment-index]') ?? null;
  // Between the early key and the one at the edge, clear of both.
  const over: string[] = [];
  for (let x = box.left - 31; x < keys[1]!.left - 1; x++) {
    for (let y = box.top; y < box.bottom; y++) if (drawnAt(x, y)) over.push(`${Math.round(x - box.left)},${Math.round(y - box.top)}`);
  }
  expect(over).toEqual([]);
  const edge = keys[1]!;
  expect(drawnAt(edge.left + 2, edge.top + edge.height / 2)?.getAttribute('data-keyframe-index')).toBe('1');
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

test.each([
  { held: { readOnly: true }, cursor: 'default' },
  { held: { disabled: true }, cursor: 'not-allowed' },
])('held $held, the ruler shows $cursor and not a scrub cursor', ({ held, cursor }) => {
  const { getByTestId } = render(
    <Timeline tracks={tracks} duration={2000} playhead={0} onChange={() => {}} onSeek={() => {}} {...held} />,
  );
  expect(getComputedStyle(getByTestId('timeline-ruler')).cursor).toBe(cursor);
});

test("a graph lane's value labels sit inside the track's clip, in the label column", async () => {
  const { getAllByTestId } = render(
    <div style={{ width: 600 }}>
      <Timeline tracks={tracks} duration={2000} playhead={0} mode="graph" onChange={() => {}} onSeek={() => {}} />
    </div>,
  );
  const track = getAllByTestId('timeline-lane-track')[0]!;
  const labels = await vi.waitFor(() => {
    const found = [...track.querySelectorAll('[data-plot-element="tick-label"][data-axis="y"][data-placement="outside"]')];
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
  track.closest('[data-testid="timeline-root"]')?.parentElement?.style.setProperty('--wzl-timeline-label-w', '32px');
  await vi.waitFor(() => {
    expect(labels.every((label) => label.getAttribute('data-placement') === 'inside')).toBe(true);
    const ruler = track.closest('[data-testid="timeline-root"]')!.querySelector('[data-testid="timeline-ruler"]')!;
    expect(track.getBoundingClientRect().left).toBeCloseTo(ruler.getBoundingClientRect().left, 0);
  });
});

test('a deeply nested row keeps its track lined up with the ruler', async () => {
  let deep = { kind: 'sampled', label: 'leaf', keys: [{ t: 0, value: 0 }], onTick: () => {} } as unknown as Track;
  for (let i = 0; i < 11; i++) deep = { kind: 'timeline', label: `n${i}`, at: 0, timeline: { duration: 1000, tracks: [deep] } } as unknown as Track;
  const { getAllByTestId, getByTestId } = render(
    <div style={{ width: 600 }}>
      <Timeline tracks={[deep]} duration={1000} playhead={0} onChange={() => {}} onSeek={() => {}} />
    </div>,
  );
  for (let open = 0; open < 11; open++) {
    await vi.waitFor(() => expect(getAllByTestId('timeline-disclosure')).toHaveLength(open + 1));
    getAllByTestId('timeline-disclosure')[open]!.click();
  }
  await vi.waitFor(() => expect(getAllByTestId('timeline-lane-track')).toHaveLength(12));
  for (const disclosure of getAllByTestId('timeline-disclosure')) {
    const box = disclosure.getBoundingClientRect();
    const label = disclosure.parentElement!.getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(label.left);
    expect(box.right).toBeLessThanOrEqual(label.right);
  }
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
  const ring = 3 * Math.SQRT2;
  const lanes = key.closest('[data-lane-key]')!.parentElement!;
  const scrollportRight = lanes.getBoundingClientRect().left + lanes.clientLeft + lanes.clientWidth;
  expect(key.getBoundingClientRect().right + ring).toBeLessThanOrEqual(scrollportRight + 0.1);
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

test.each([{ readOnly: true }, { disabled: true }])('a held timeline leaves touch panning available (%j)', (hold) => {
  const { getByTestId, getAllByTestId } = render(
    <Timeline {...hold} tracks={tracks} duration={2000} playhead={0} onChange={() => {}} onSeek={() => {}} />,
  );
  expect(getComputedStyle(getByTestId('timeline-ruler')).touchAction).toBe('auto');
  expect(getComputedStyle(getAllByTestId('timeline-key')[0]!).touchAction).toBe('auto');
});

test.each([{ readOnly: true }, { disabled: true }])('a held graph plot leaves touch panning available (%j)', async (hold) => {
  const { getAllByTestId } = render(
    <Timeline {...hold} tracks={tracks} duration={2000} playhead={0} mode="graph" onChange={() => {}} onSeek={() => {}} />,
  );
  await vi.waitFor(() => {
    const key = getAllByTestId('timeline-lane-track')[0]!.querySelector('[data-keyframe-index]');
    expect(key).not.toBeNull();
    expect(getComputedStyle(key!).touchAction).toBe('auto');
    expect(getComputedStyle(key!.closest('svg')!).touchAction).toBe('auto');
  });
});

test.each(['rtl', 'narrow column', 'wide values'])('graph value labels move inside with %s', async (scenario) => {
  const tiny = [{ kind: 'sampled', label: 'Value', keys: [{ t: 0, value: 0.00001 }, { t: 1000, value: 0.00002 }], onTick: () => {} }] as unknown as Track[];
  const style = { width: 600, '--wzl-timeline-label-w': scenario === 'narrow column' ? '32px' : '120px' };
  const { getByTestId } = render(
    <div dir={scenario === 'rtl' ? 'rtl' : 'ltr'} style={style}>
      <Timeline tracks={scenario === 'wide values' ? tiny : tracks.slice(0, 1)} duration={2000} playhead={0} mode="graph" onChange={() => {}} onSeek={() => {}} />
    </div>,
  );
  const track = getByTestId('timeline-lane-track');
  await vi.waitFor(() => {
    const labels = track.querySelectorAll('[data-plot-element="tick-label"][data-axis="y"]');
    expect(labels.length).toBeGreaterThan(0);
    expect([...labels].every((label) => label.getAttribute('data-placement') === 'inside')).toBe(true);
  });
  const ruler = getByTestId('timeline-ruler').getBoundingClientRect();
  expect(track.getBoundingClientRect().left).toBeCloseTo(ruler.left, 0);
  expect(track.getBoundingClientRect().right).toBeCloseTo(ruler.right, 0);
});
