import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook } from '@testing-library/react';
import { ToolbarDock } from './ToolbarDock';
import { useDockDrag } from './useDockDrag';
import type { ToolbarLayout } from './layout';
import { bar, bars, docks, handle, installDockGeometry, press, pt, release, scroll, setup, start } from './testing/dockHarness';

installDockGeometry();

const ghost = bar('ghost', { render: () => null });
const Hidden = () => null;

describe('a drag beside a bar drawn as nothing', () => {
  it('calls nothing for a drop back in the slot the bar was drawn in', () => {
    const onChange = setup(start([['file', 'ghost', 'view']]), [...bars, ghost]);
    press(handle('File'), [50, 15], [[60, 15], [65, 15]]);
    release([65, 15]);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('pointer geometry', () => {
  it('packs end bars against the far edge and leaves no slot for a hidden bar', () => {
    const nil = bar('nil', { render: () => <Hidden /> });
    setup({ ...start([['file', 'nil', 'view', 'shape']]), atEnd: ['shape'] }, [...bars, nil]);
    const box = (id: string) => document.querySelector(`[data-dock-bar="${id}"]`)!.getBoundingClientRect();
    expect(box('nil').width).toBe(0);
    expect(box('view').left).toBe(100);
    expect(box('shape').right).toBe(800);
  });

  it('drops into an empty side dock below an occupied top row', () => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    press(handle('File'), [50, 15], [[10, 75]]);
    release([10, 75]);
    expect(onChange.mock.calls[0]![0].docks.left).toEqual([['file']]);
  });
});

describe('the release of a drag', () => {
  it('drops where the pointer is let go, past the last move', () => {
    const onChange = setup(start([['file', 'view'], ['shape']]));
    press(handle('File'), [50, 15], [[60, 15], [190, 15]]);
    release([150, 45]);
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['view'], ['shape', 'file']]);
  });

  it('drops where it is let go when the release itself crosses the threshold', () => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    press(handle('File'), [50, 15], []);
    release([260, 15]);
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['view', 'shape', 'file']]);
  });

  it('moves the bar in the layout the host has now, keeping a change it made mid-drag', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    const dock = (layout: ToolbarLayout) => <ToolbarDock docks={docks} bars={bars} layout={layout} movable onLayoutChange={onChange} />;
    const { rerender } = render(dock(start([['file', 'view', 'shape']])));
    press(handle('File'), [50, 15], [[60, 15], [160, 15]]);
    rerender(dock(start([['file', 'view']], [], [['shape']])));
    release([160, 15]);
    expect(onChange.mock.calls[0]![0].docks).toEqual({ top: [['view', 'file']], left: [], bottom: [['shape']] });
  });
});

describe('a drag while the host changes the dock', () => {
  it('drops nothing into a dock the host took away mid-drag', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    const layout = start([['file', 'view']], [['shape']]);
    const dock = (offered: typeof docks) => <ToolbarDock docks={offered} bars={bars} layout={layout} movable onLayoutChange={onChange} />;
    const { rerender } = render(dock(docks));
    press(handle('View'), [150, 15], [[150, 30], [15, 180]]);
    rerender(dock(docks.filter((d) => d.id !== 'left')));
    fireEvent.pointerMove(document, pt(15, 185));
    expect(document.querySelector('[data-dock-drop]')).toBeNull();
    release([15, 185]);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('a drag while the host changes what the bar may do', () => {
  const host = (offered: typeof bars, layout: ToolbarLayout, onChange: (l: ToolbarLayout) => void, told = true) => (
    <ToolbarDock docks={docks} bars={offered} layout={layout} movable onLayoutChange={told ? onChange : undefined} />
  );

  it('drops nothing into a dock the bar may no longer enter', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    const layout = start([['file', 'view']], [['shape']]);
    const { rerender } = render(host(bars, layout, onChange));
    press(handle('View'), [150, 15], [[150, 30], [15, 180]]);
    rerender(host([bars[0]!, bar('view', { docks: ['top'] }), bars[2]!], layout, onChange));
    fireEvent.pointerMove(document, pt(15, 185));
    expect(document.querySelector('[data-dock="left"]')).toHaveAttribute('data-dock-unavailable');
    release([15, 185]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('drops into a dock the bar was let into mid-drag', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    const layout = start([['file', 'view']], [['shape']]);
    const { rerender } = render(host([bars[0]!, bar('view', { docks: ['top'] }), bars[2]!], layout, onChange));
    press(handle('View'), [150, 15], [[150, 30], [15, 180]]);
    expect(document.querySelector('[data-dock="left"]')).toHaveAttribute('data-dock-unavailable');
    rerender(host(bars, layout, onChange));
    fireEvent.pointerMove(document, pt(15, 185));
    expect(document.querySelector('[data-dock="left"]')).not.toHaveAttribute('data-dock-unavailable');
    release([15, 185]);
    expect(onChange.mock.calls[0]![0].docks).toEqual({ top: [['file']], left: [['shape', 'view']], bottom: [] });
  });

  it('returns a toolbar to its slot when floating is revoked while the pointer is still', async () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    const layout = start([['file', 'view']]);
    const floats = [bar('file', { float: true }), bars[1]!];
    const { rerender } = render(host(floats, layout, onChange));
    press(handle('File'), [50, 15], [[50, 30], [400, 300]]);
    expect(document.querySelector('[data-dock-held="file"]')).not.toBeNull();
    await act(async () => rerender(host([bar('file'), bars[1]!], layout, onChange)));
    expect(document.querySelector('[data-dock-held]')).toBeNull();
    release([410, 300]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it.each([() => null, () => <Hidden />])('cancels a lifted toolbar that stops drawing', (hidden) => {
    const onChange = vi.fn();
    const layout = start([['file', 'view']]);
    const file = bar('file', { float: true });
    const { rerender } = render(host([file, bars[1]!], layout, onChange));
    press(handle('File'), [50, 15], [[400, 300]]);
    expect(document.querySelector('[data-dock-held="file"]')).not.toBeNull();
    rerender(host([{ ...file, render: hidden }, bars[1]!], layout, onChange));
    expect(document.querySelector('[data-dock-held]')).toBeNull();
    release([400, 300]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('floats a bar horizontal once it may no longer run vertical', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    const layout: ToolbarLayout = { docks: { top: [['view']] }, floating: { file: { x: 300, y: 200, anchor: null, orientation: 'vertical' } } };
    const { rerender } = render(host([bar('file', { float: true }), bars[1]!], layout, onChange));
    press(handle('File'), [310, 210], [[320, 210], [400, 300]]);
    rerender(host([bar('file', { float: true, vertical: false }), bars[1]!], layout, onChange));
    fireEvent.pointerMove(document, pt(410, 300));
    release([410, 300]);
    expect(onChange.mock.calls[0]![0].floating.file).toMatchObject({ orientation: 'horizontal' });
  });

  it('ends once the host stops listening for moves, and the release moves nothing', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    const layout = start([['file', 'view', 'shape']]);
    const { rerender } = render(host(bars, layout, onChange));
    press(handle('File'), [50, 15], [[60, 15], [260, 15]]);
    rerender(host(bars, layout, onChange, false));
    expect(document.querySelector('[data-dock-dragging], [data-dock-drop]')).toBeNull();
    release([260, 15]);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('a drag while the host changes the rows', () => {
  it('drops by the rows as drawn now, after the host inserts one above', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    const dock = (layout: ToolbarLayout) => <ToolbarDock docks={docks} bars={bars} layout={layout} movable onLayoutChange={onChange} />;
    const { rerender } = render(dock(start([['file', 'view']], [], [['shape']])));
    press(handle('View'), [150, 15], [[160, 15], [120, 15]]);
    rerender(dock(start([['shape'], ['file', 'view']])));
    fireEvent.pointerMove(document, pt(10, 45));
    expect(document.querySelector('[data-dock-bar="file"]')).toHaveAttribute('data-dock-drop', 'before');
    release([10, 45]);
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['shape'], ['view', 'file']]);
  });
});

describe('a drag when the dock stops being movable', () => {
  it('ends the drag, and the release moves nothing', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    const dock = (movable: boolean) => <ToolbarDock docks={docks} bars={bars} layout={start([['file', 'view', 'shape']])} movable={movable} onLayoutChange={onChange} />;
    const { rerender } = render(dock(true));
    press(handle('File'), [50, 15], [[60, 15], [260, 15]]);
    rerender(dock(false));
    expect(document.querySelector('[data-dock-dragging], [data-dock-drop]')).toBeNull();
    fireEvent.pointerMove(document, pt(250, 15));
    release([250, 15]);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('a drag while the docks scroll', () => {
  it('drops by where the rows are drawn now', () => {
    const onChange = setup(start([['file', 'view'], ['shape']]));
    press(handle('File'), [50, 15], [[60, 15]]);
    scroll.y = 100;
    fireEvent.pointerMove(document, pt(150, -55));
    release([150, -55]);
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['view'], ['shape', 'file']]);
  });
});

describe('a move the host has not taken up', () => {
  const order = () => Array.from(document.querySelectorAll('[data-dock-bar]'), (el) => el.getAttribute('data-dock-bar'));

  it('stays drawn when the host passes fresh bars with the same layout', () => {
    const layout = start([['file', 'view', 'shape']]);
    const dock = (offered: typeof bars) => <ToolbarDock docks={docks} bars={offered} layout={layout} movable onLayoutChange={() => {}} />;
    const { rerender } = render(dock(bars));
    press(handle('File'), [50, 15], [[60, 15], [260, 15]]);
    release([260, 15]);
    expect(order()).toEqual(['view', 'shape', 'file']);
    rerender(dock([...bars]));
    expect(order()).toEqual(['view', 'shape', 'file']);
    rerender(dock([...bars, bar('pin')]));
    expect(order()).toEqual(['view', 'shape', 'file', 'pin']);
  });

  it('stays superseded once the host has answered, through a reset to the defaults', () => {
    const dock = (layout: ToolbarLayout | undefined) => <ToolbarDock docks={docks} bars={bars} layout={layout} movable onLayoutChange={() => {}} />;
    const { rerender } = render(dock(undefined));
    expect(order()).toEqual(['file', 'view', 'shape']);
    press(handle('File'), [50, 15], [[60, 15], [260, 15]]);
    release([260, 15]);
    expect(order()).toEqual(['view', 'shape', 'file']);
    rerender(dock(start([['view', 'shape', 'file']])));
    rerender(dock(undefined));
    expect(order()).toEqual(['file', 'view', 'shape']);
  });

  it('gives way to the host’s next layout', () => {
    const dock = (layout: ToolbarLayout) => <ToolbarDock docks={docks} bars={bars} layout={layout} movable onLayoutChange={() => {}} />;
    const { rerender } = render(dock(start([['file', 'view', 'shape']])));
    press(handle('File'), [50, 15], [[60, 15], [260, 15]]);
    release([260, 15]);
    rerender(dock(start([['shape', 'file', 'view']])));
    expect(order()).toEqual(['shape', 'file', 'view']);
  });
});

describe('the handlers kept for each bar', () => {
  // A proxy: a map's size is not in reach, so a bar that comes back getting handlers made afresh shows its old ones
  // were let go.
  it('lets a removed bar’s handlers go', () => {
    const layout = start([['file', 'view']]);
    const nulls = { current: null };
    const { result, rerender } = renderHook(({ offered }) => useDockDrag({ root: nulls, layer: nulls, docks, bars: offered, layout, source: layout, onLayoutChange: () => {}, movable: true }), { initialProps: { offered: bars } });
    const was = result.current.handlers('file');
    expect(result.current.handlers('file')).toBe(was);
    rerender({ offered: bars.slice(1) });
    rerender({ offered: bars });
    expect(result.current.handlers('file')).not.toBe(was);
  });
});

describe('the drop mark in a row a stylesheet sets right to left', () => {
  it('is drawn for the row’s measured direction, not the document’s', () => {
    setup(start([['file', 'view', 'shape']]));
    press(handle('File'), [50, 15], [[60, 15], [190, 15]]);
    expect(document.querySelector('[data-dock-drop]')).not.toHaveAttribute('data-dock-rtl');
    release([50, 15]);
    document.querySelector<HTMLElement>('[data-dock-row]')!.style.direction = 'rtl';
    press(handle('File'), [50, 15], [[60, 15], [190, 15]]);
    const marked = document.querySelector('[data-dock-drop]');
    expect(marked).not.toBeNull();
    expect(marked).toHaveAttribute('data-dock-rtl');
  });
});

describe('the bars a drag passes over', () => {
  it('are not asked to render again as the pointer moves', () => {
    const calls: Record<string, number> = {};
    const counted = bars.map((b) => ({ ...b, render: (o: Parameters<typeof b.render>[0]) => { calls[b.id] = (calls[b.id] ?? 0) + 1; return b.render(o); } }));
    setup(start([['file', 'view', 'shape']]), counted);
    press(handle('File'), [50, 15], [[60, 15]]);
    const lifted = { ...calls };
    for (const [x, y] of [[100, 15], [190, 15], [260, 15], [150, 45]]) fireEvent.pointerMove(document, pt(x!, y!));
    expect(calls).toEqual(lifted);
    release([150, 45]);
  });
});

it.each(['reorients', 'redocks', 'moves'] as const)('keeps the grab position when the host %s the dragged bar', (change) => {
  const offered = [bar('file', { float: true }), bars[1]!];
  const onChange = vi.fn<(l: ToolbarLayout) => void>();
  const initial: ToolbarLayout = {
    docks: { top: [['view']] },
    floating: { file: { x: 300, y: 200, anchor: null, orientation: 'horizontal' } },
  };
  const draw = (layout: ToolbarLayout) => <ToolbarDock docks={docks} bars={offered} layout={layout} movable onLayoutChange={onChange} />;
  const { container, rerender } = render(draw(initial));
  container.querySelector('[data-dock-floating=""][data-dock-bar="file"]')!.getBoundingClientRect = () => new DOMRect(300, 200, 100, 30);
  press(handle('File'), [310, 210], [[320, 210], [400, 300]]);
  rerender(draw(change === 'redocks'
    ? start([['view']], [['file']])
    : { ...initial, floating: { file: { x: 200, y: 100, anchor: null, orientation: change === 'reorients' ? 'vertical' : 'horizontal' } } }));
  release([410, 310]);
  expect(onChange.mock.calls[0]![0].floating.file).toMatchObject({
    x: 400, y: 300, orientation: change === 'moves' ? 'horizontal' : 'vertical',
  });
});
