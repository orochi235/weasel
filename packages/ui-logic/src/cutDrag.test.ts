import { describe, expect, it, vi } from 'vitest';
import { LIST_END } from './cuts';
import { startCutDrag, type CutDragHost } from './cutDrag';

const ROW = 20;
/** Rows stacked down from 0, `ROW` pixels each; a point in the gap above row `i` is `ROW * i + 1`. */
const stacked = (ids: readonly string[]) => () => ids.map((_, i) => ({ start: ROW * i, end: ROW * (i + 1) }));
const gap = (i: number) => ({ x: 0, y: ROW * i + 1 });

function hostOf(over: Partial<CutDragHost> = {}) {
  const ids = over.ids ?? ['a', 'b', 'c', 'd', 'e', 'f'];
  const h: CutDragHost = {
    ids, cuts: ['c', 'e'], rules: { minGroup: 1 }, axis: 'y', movable: true, spans: stacked(ids),
    onPreview: vi.fn(), onCutsChange: vi.fn(), ...over,
  };
  return h;
}

describe('startCutDrag', () => {
  it('keeps a change the owner made to another cut mid-drag', () => {
    const h = hostOf();
    const drag = startCutDrag(() => h, h.cuts[0]!, 'ltr');
    drag.follow(gap(3));
    h.cuts = ['c', 'f'];
    drag.sync();
    drag.end('commit');
    expect(h.onCutsChange).toHaveBeenCalledWith(['d', 'f']);
  });

  it('reads the gap against the rows shown now, not those at the press', () => {
    const h = hostOf({ cuts: ['d'] });
    const drag = startCutDrag(() => h, h.cuts[0]!, 'ltr');
    h.ids = ['x', 'a', 'b', 'c', 'd', 'e', 'f'];
    h.spans = stacked(h.ids);
    drag.follow(gap(3));
    drag.end('commit');
    expect(h.onCutsChange).toHaveBeenCalledWith(['c']);
  });

  it('drops a cut below the last row under minGroup 0, naming the end', () => {
    const h = hostOf({ cuts: ['c'], rules: { minGroup: 0 } });
    const drag = startCutDrag(() => h, h.cuts[0]!, 'ltr');
    drag.follow({ x: 0, y: ROW * 6 + 30 });
    drag.end('commit');
    expect(h.onCutsChange).toHaveBeenCalledWith([LIST_END]);
  });

  it('ends without a change when the list is held mid-drag', () => {
    const h = hostOf();
    const drag = startCutDrag(() => h, h.cuts[0]!, 'ltr');
    drag.follow(gap(3));
    h.movable = false;
    drag.sync();
    expect(h.onPreview).toHaveBeenLastCalledWith(null);
    drag.end('commit');
    expect(h.onCutsChange).not.toHaveBeenCalled();
  });

  it('ends without a change when its cut is removed mid-drag', () => {
    const h = hostOf();
    const drag = startCutDrag(() => h, h.cuts[0]!, 'ltr');
    drag.follow(gap(3));
    h.cuts = ['e'];
    drag.sync();
    expect(drag.over).toBe(true);
    expect(h.onPreview).toHaveBeenLastCalledWith(null);
    drag.end('commit');
    expect(h.onCutsChange).not.toHaveBeenCalled();
  });

  it('shows the moved cut in its own slot, and reports once at the release', () => {
    const h = hostOf();
    const drag = startCutDrag(() => h, h.cuts[1]!, 'ltr');
    drag.follow(gap(5));
    expect(h.onPreview).toHaveBeenLastCalledWith({ cuts: ['c', 'f'], slot: 1 });
    expect(h.onCutsChange).not.toHaveBeenCalled();
    drag.end('commit');
    expect(h.onCutsChange).toHaveBeenCalledTimes(1);
    expect(h.onCutsChange).toHaveBeenCalledWith(['c', 'f']);
  });

  it('commits the last preview even if the row midpoints change before release', () => {
    const h = hostOf({ cuts: ['c'] });
    const drag = startCutDrag(() => h, 'c', 'ltr');
    drag.follow({ x: 0, y: 51 });
    expect(h.onPreview).toHaveBeenLastCalledWith({ cuts: ['d'], slot: 0 });
    const spans = h.spans();
    h.spans = () => spans.map(({ start, end }) => ({ start: start + 5, end: end + 5 }));
    drag.end('commit');
    expect(h.onCutsChange).toHaveBeenCalledExactlyOnceWith(['d']);
  });

  it('reads a right-to-left horizontal list from the right', () => {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    // Row 0 at the right: each row 20 px wide, leftward from 120.
    const spans = () => ids.map((_, i) => ({ start: 120 - ROW * (i + 1), end: 120 - ROW * i }));
    const h = hostOf({ ids, cuts: ['d'], axis: 'x', spans });
    const drag = startCutDrag(() => h, h.cuts[0]!, 'rtl');
    // Just left of row 1's left edge (x 80): past rows 0 and 1, so gap 2.
    drag.follow({ x: 79, y: 0 });
    drag.end('commit');
    expect(h.onCutsChange).toHaveBeenCalledWith(['c']);
  });
});

it('cancels when the cut stops drawing, even if the owner retains its name', () => {
  const h = hostOf({ cuts: ['c'] });
  const ids = h.ids;
  const drag = startCutDrag(() => h, 'c', 'ltr');
  drag.follow(gap(3));
  h.ids = ids.filter((id) => id !== 'c');
  h.spans = stacked(h.ids);
  drag.sync();
  expect(drag.over).toBe(true);
  h.ids = ids;
  h.spans = stacked(ids);
  drag.end('commit');
  expect(h.onCutsChange).not.toHaveBeenCalled();
});

it('updates the stationary preview against new row geometry', () => {
  const h = hostOf({ cuts: ['c'] });
  const drag = startCutDrag(() => h, 'c', 'ltr');
  drag.follow(gap(4));
  h.ids = ['x', ...h.ids];
  h.spans = () => [
    { start: 0, end: ROW * 2 },
    ...stacked(h.ids.slice(1))().map(({ start, end }) => ({ start: start + ROW * 2, end: end + ROW * 2 })),
  ];
  drag.sync();
  expect(h.onPreview).toHaveBeenLastCalledWith({ cuts: ['c'], slot: 0 });
});
