import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { PrefOrder } from '@weasel-js/prefs';
import { Bar, BarMenu } from '../Bar';
import { barNodeChildren, type BarNode } from '../PrefsBar';
import { ToolbarDock } from './ToolbarDock';
import type { ToolbarLayout } from './layout';
import { Harness, bar, bars, docks, handle, installDockGeometry, press, pt, release, setup, start, withPin, wrapper } from './testing/dockHarness';

installDockGeometry();


describe('dragging a bar by its handle', () => {
  it('reorders a bar within its row, marking the dragged bar and where it lands until the release', () => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    press(handle('File'), [50, 15], [[60, 15], [260, 15]]);
    expect(wrapper('file')).toHaveAttribute('data-dock-dragging');
    expect(wrapper('shape')).toHaveAttribute('data-dock-drop', 'after');
    expect(onChange).not.toHaveBeenCalled();
    release([260, 15]);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]![0].docks).toEqual({ top: [['view', 'shape', 'file']], left: [], bottom: [] });
    expect(document.querySelector('[data-dock-dragging], [data-dock-drop]')).toBeNull();
  });

  it('marks the bar it lands before', () => {
    setup(start([['file', 'view', 'shape']]));
    press(handle('Shape'), [250, 15], [[240, 15], [140, 15]]);
    expect(wrapper('view')).toHaveAttribute('data-dock-drop', 'before');
    release([140, 15]);
  });

  it('moves a bar onto another dock it may sit in', () => {
    const onChange = setup(start([['file', 'view']], [['shape']]));
    press(handle('View'), [150, 15], [[150, 30], [15, 180]]);
    expect(wrapper('shape')).toHaveAttribute('data-dock-drop', 'after');
    release([15, 180]);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]![0].docks).toEqual({ top: [['file']], left: [['shape', 'view']], bottom: [] });
  });

  it('moves a bar to another row of its dock', () => {
    const onChange = setup(start([['file', 'view'], ['shape']]));
    press(handle('File'), [50, 15], [[50, 25], [150, 45]]);
    release([150, 45]);
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['view'], ['shape', 'file']]);
  });

  it('makes a new row below the last row, within half a row of it', () => {
    const onChange = setup(start([['file', 'view'], ['shape']]));
    press(handle('File'), [50, 15], [[50, 30], [50, 70]]);
    expect(document.querySelector('[data-dock="top"] [data-dock-drop="row"]')).not.toBeNull();
    release([50, 70]);
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['view'], ['shape'], ['file']]);
  });

  it('makes a new row above the first row, within half a row of it', () => {
    const onChange = setup(start([['file', 'view']], [], [['shape']]));
    press(handle('File'), [50, 15], [[50, 30], [50, 490]]);
    expect(document.querySelector('[data-dock="bottom"] [data-dock-drop="row"]')).not.toBeNull();
    release([50, 490]);
    expect(onChange.mock.calls[0]![0].docks).toEqual({ top: [['view']], left: [], bottom: [['file'], ['shape']] });
  });

  it('refuses a dock the bar may not sit in, and marks it unavailable for the drag', () => {
    const onChange = setup(start([['pin', 'file']], [['shape']]), withPin);
    press(handle('Pin'), [50, 15], [[50, 30], [15, 180]]);
    expect(document.querySelector('[data-dock="left"]')).toHaveAttribute('data-dock-unavailable');
    expect(document.querySelector('[data-dock="top"]')).not.toHaveAttribute('data-dock-unavailable');
    expect(document.querySelector('[data-dock-drop]')).toBeNull();
    release([15, 180]);
    expect(onChange).not.toHaveBeenCalled();
    expect(document.querySelector('[data-dock-unavailable]')).toBeNull();
  });

  it('calls nothing for a drop where the bar already is', () => {
    const onChange = setup(start([['file', 'view']]));
    press(handle('File'), [50, 15], [[60, 15], [70, 15]]);
    release([70, 15]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('restores everything on Escape, and the release after it calls nothing', () => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    press(handle('File'), [50, 15], [[60, 15], [260, 15]]);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(document.querySelector('[data-dock-dragging], [data-dock-drop]')).toBeNull();
    release([260, 15]);
    expect(onChange).not.toHaveBeenCalled();
  });

  // A proxy: jsdom has no pointer capture, so it cannot show a capture at the press retargeting the release and
  // killing the click on the bar. What it can show is that nothing asked for one.
  it('drags from the move a host has not taken up yet, as drawn', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    render(<ToolbarDock docks={docks} bars={bars} layout={start([['file', 'view', 'shape']])} movable onLayoutChange={onChange} />);
    act(() => void fireEvent.keyDown(handle('File'), { key: 'ArrowRight', altKey: true }));
    press(handle('File'), [150, 15], [[140, 15], [40, 15]]);
    expect(wrapper('view')).toHaveAttribute('data-dock-drop', 'before');
    expect(Array.from(document.querySelectorAll('[data-dock-bar]'), (el) => el.getAttribute('data-dock-bar'))).toEqual(['view', 'file', 'shape']);
    release([40, 15]);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange.mock.calls[1]![0].docks.top).toEqual([['file', 'view', 'shape']]);
  });

  it('captures nothing at the press, only once the press is a drag', () => {
    const capture = vi.fn();
    Element.prototype.setPointerCapture = capture;
    try {
      setup(start([['file', 'view']]));
      fireEvent.pointerDown(handle('File'), pt(50, 15));
      expect(capture).not.toHaveBeenCalled();
      fireEvent.pointerMove(document, pt(90, 15));
      expect(capture).toHaveBeenCalledTimes(1);
      release([90, 15]);
    } finally {
      delete (Element.prototype as Partial<Element>).setPointerCapture;
    }
  });
});

describe('moving a bar from its handle with Alt+arrows', () => {
  const key = (el: Element, k: string) => act(() => void fireEvent.keyDown(el, { key: k, altKey: true }));

  it('moves one slot along its row, keeping focus on the handle and announcing where it landed', () => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    handle('File').focus();
    key(handle('File'), 'ArrowRight');
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['view', 'file', 'shape']]);
    expect(document.activeElement).toBe(handle('File'));
    const say = document.querySelector('[data-dock-announce]');
    expect(say).toHaveTextContent('File toolbar, top dock, row 1, position 2 of 3');
    expect(say).toHaveAttribute('aria-live', 'polite');
    expect(say).toHaveAttribute('aria-atomic', 'true');
    // A role of status would collide with an app's own status bar.
    expect(say).not.toHaveAttribute('role');
    key(handle('File'), 'ArrowLeft');
    expect(onChange.mock.calls[1]![0].docks.top).toEqual([['file', 'view', 'shape']]);
  });

  it('follows the drawn direction in a right-to-left row', () => {
    const onChange = vi.fn<(l: ToolbarLayout) => void>();
    render(<div style={{ direction: 'rtl' }}><Harness initial={start([['file', 'view', 'shape']])} onChange={onChange} /></div>);
    key(handle('File'), 'ArrowLeft');
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['view', 'file', 'shape']]);
    key(handle('File'), 'ArrowRight');
    expect(onChange.mock.calls[1]![0].docks.top).toEqual([['file', 'view', 'shape']]);
  });

  it('does nothing before a row’s start, and sends a row’s last start bar on to its far end', () => {
    const onChange = setup(start([['file', 'view', 'shape']]));
    key(handle('File'), 'ArrowLeft');
    expect(onChange).not.toHaveBeenCalled();
    key(handle('Shape'), 'ArrowRight');
    expect(onChange.mock.calls[0]![0].atEnd).toEqual(['shape']);
    expect(document.querySelector('[data-dock-announce]')).toHaveTextContent('Shape toolbar, top dock, row 1, position 3 of 3, at the end');
  });

  it('moves to the next and previous row, at the same index clamped', () => {
    const onChange = setup(start([['file', 'view'], ['shape']]));
    handle('View').focus();
    key(handle('View'), 'ArrowDown');
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['file'], ['shape', 'view']]);
    expect(document.activeElement).toBe(handle('View'));
    expect(document.querySelector('[data-dock-announce]')).toHaveTextContent('View toolbar, top dock, row 2, position 2 of 2');
    key(handle('View'), 'ArrowUp');
    expect(onChange.mock.calls[1]![0].docks.top).toEqual([['file', 'view'], ['shape']]);
  });

  it('keeps focus on the handle of a bar moved into another row under StrictMode', () => {
    render(<Harness initial={start([['file', 'view'], ['shape']])} onChange={vi.fn()} />, { reactStrictMode: true });
    handle('View').focus();
    key(handle('View'), 'ArrowDown');
    expect(document.activeElement).toBe(handle('View'));
  });

  it('moves past the last row into the first row of the next dock it may sit in, at that row’s end', () => {
    const onChange = setup(start([['file', 'view']], [['shape'], ['pin2']], []), [...bars, bar('pin2', { docks: ['left'] })]);
    handle('File').focus();
    key(handle('File'), 'ArrowDown');
    expect(onChange.mock.calls[0]![0].docks).toEqual({ top: [['view']], left: [['shape', 'file'], ['pin2']], bottom: [] });
    expect(document.activeElement).toBe(handle('File'));
  });

  it('moves past the first column into the last row of the previous dock it may sit in, at that row’s end', () => {
    const onChange = setup(start([['file'], ['view']], [['shape']], []));
    handle('Shape').focus();
    key(handle('Shape'), 'ArrowLeft');
    expect(onChange.mock.calls[0]![0].docks).toEqual({ top: [['file'], ['view', 'shape']], left: [], bottom: [] });
    expect(document.activeElement).toBe(handle('Shape'));
  });

  it('skips a dock the bar may not sit in', () => {
    const onChange = setup(start([['file', 'pin3']], [['shape']], [['view']]), [...bars, bar('pin3', { docks: ['top', 'bottom'] })]);
    key(handle('Pin3'), 'ArrowDown');
    expect(onChange.mock.calls[0]![0].docks).toEqual({ top: [['file']], left: [['shape']], bottom: [['view', 'pin3']] });
  });

  it('does nothing past the last dock the bar may sit in', () => {
    const onChange = setup(start([['file', 'pin']], [['shape']]), withPin);
    key(handle('Pin'), 'ArrowDown');
    key(handle('Pin'), 'ArrowUp');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('moves the bar, not an item, from the handle; and an item, not the bar, from the item', () => {
    const items = vi.fn<(o: PrefOrder) => void>();
    const nodes: BarNode[] = ['a', 'b'].map((k) => ({ kind: 'cell', path: k, content: <button type="button">{k}</button> }));
    const onChange = setup(start([['tools', 'view']]), [bar('tools', {}, nodes, items), bar('view')]);
    key(handle('Tools'), 'ArrowRight');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(items).not.toHaveBeenCalled();
    key(screen.getByRole('button', { name: 'a' }), 'ArrowRight');
    expect(items).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

const flat = bar('flat', { vertical: undefined });

describe('a left dock', () => {
  const key = (el: Element, k: string) => act(() => void fireEvent.keyDown(el, { key: k, altKey: true }));
  // A floating bar is placed from what a ResizeObserver reports, which jsdom has none of.
  const realRO = globalThis.ResizeObserver;
  beforeAll(() => {
    globalThis.ResizeObserver = class {
      constructor(private cb: ResizeObserverCallback) {}
      observe(target: Element) {
        this.cb([{ target, contentRect: { width: 100, height: 30 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
  });
  afterAll(() => {
    globalThis.ResizeObserver = realRO;
  });

  it('refuses a bar that may not run vertical, marking the dock unavailable for the drag', () => {
    const onChange = setup(start([['flat', 'file']], [['shape']]), [...bars, flat]);
    press(handle('Flat'), [50, 15], [[50, 30], [15, 180]]);
    expect(document.querySelector('[data-dock="left"]')).toHaveAttribute('data-dock-unavailable');
    expect(document.querySelector('[data-dock="top"]')).not.toHaveAttribute('data-dock-unavailable');
    expect(document.querySelector('[data-dock-drop]')).toBeNull();
    release([15, 180]);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('drops along a column by y', () => {
    const onChange = setup(start([], [['file', 'view', 'shape']]));
    press(handle('File'), [15, 150], [[15, 160], [15, 360]]);
    expect(wrapper('shape')).toHaveAttribute('data-dock-drop', 'after');
    release([15, 360]);
    expect(onChange.mock.calls[0]![0].docks.left).toEqual([['view', 'shape', 'file']]);
  });

  it('drops across columns by x', () => {
    const onChange = setup(start([], [['file'], ['view']]));
    press(handle('File'), [15, 150], [[25, 150], [45, 250]]);
    release([45, 250]);
    expect(onChange.mock.calls[0]![0].docks.left).toEqual([['view', 'file']]);
  });

  it('makes a new column right of the last, within half a column of it', () => {
    const onChange = setup(start([], [['file', 'view']]));
    press(handle('File'), [15, 150], [[25, 150], [40, 150]]);
    expect(document.querySelector('[data-dock="left"] [data-dock-drop="row"]')).not.toBeNull();
    release([40, 150]);
    expect(onChange.mock.calls[0]![0].docks.left).toEqual([['view'], ['file']]);
  });

  it('moves a bar along its column with Alt+Up and Alt+Down, announcing the column', () => {
    const onChange = setup(start([], [['file', 'view', 'shape']]));
    key(handle('File'), 'ArrowDown');
    expect(onChange.mock.calls[0]![0].docks.left).toEqual([['view', 'file', 'shape']]);
    expect(document.querySelector('[data-dock-announce]')).toHaveTextContent('File toolbar, left dock, column 1, position 2 of 3');
    key(handle('File'), 'ArrowUp');
    expect(onChange.mock.calls[1]![0].docks.left).toEqual([['file', 'view', 'shape']]);
  });

  it('moves a bar across columns with Alt+Left and Alt+Right', () => {
    const onChange = setup(start([], [['file', 'view'], ['shape']]));
    key(handle('View'), 'ArrowRight');
    expect(onChange.mock.calls[0]![0].docks.left).toEqual([['file'], ['shape', 'view']]);
    key(handle('View'), 'ArrowLeft');
    expect(onChange.mock.calls[1]![0].docks.left).toEqual([['file', 'view'], ['shape']]);
  });

  it('moves past its last column into the next dock with Alt+Right', () => {
    const onChange = setup(start([['file']], [['shape']], [['view']]));
    key(handle('Shape'), 'ArrowRight');
    expect(onChange.mock.calls[0]![0].docks).toEqual({ top: [['file']], left: [], bottom: [['view', 'shape']] });
  });

  it('is skipped by Alt+arrows for a bar that may not run vertical', () => {
    const onChange = setup(start([['file', 'flat']], [['shape']], [['view']]), [...bars, flat]);
    key(handle('Flat'), 'ArrowDown');
    expect(onChange.mock.calls[0]![0].docks).toEqual({ top: [['file']], left: [['shape']], bottom: [['view', 'flat']] });
  });

  it('floats a bar vertical with Alt+Enter, and docks it horizontal in a top dock with Alt+Enter again', () => {
    const onChange = setup(start([['file']], [['shape']]), [bars[0]!, bar('shape', { float: true })]);
    key(handle('Shape'), 'Enter');
    expect(onChange.mock.calls[0]![0].floating.shape).toMatchObject({ orientation: 'vertical' });
    expect(screen.getByRole('toolbar', { name: 'Shape' })).toHaveAttribute('aria-orientation', 'vertical');
    key(handle('Shape'), 'Enter');
    expect(onChange.mock.calls[1]![0].docks.top).toEqual([['file', 'shape']]);
    expect(screen.getByRole('toolbar', { name: 'Shape' })).toHaveAttribute('aria-orientation', 'horizontal');
  });

  it('tears a bar off across its column, by x, and floats it vertical', () => {
    const onChange = setup(start([['file']], [['shape']]), [bars[0]!, bar('shape', { float: true })]);
    press(handle('Shape'), [15, 150], [[15, 160], [60, 160], [120, 160]]);
    expect(document.querySelector('[data-dock-floating][data-dock-bar="shape"]')).not.toBeNull();
    release([120, 160]);
    expect(onChange.mock.calls[0]![0].floating.shape).toMatchObject({ orientation: 'vertical' });
  });
});

describe('a bar drawn as nothing', () => {
  function Nothing() {
    return null;
  }
  const ghost = bar('ghost', { render: () => null });
  const nil = bar('nil', { render: () => <Nothing /> });
  const offered = [...bars, ghost, nil];
  const row = [['file', 'ghost', 'view', 'nil', 'shape']];

  it('gets no slot when its render is null, and an empty one when what it renders draws nothing', () => {
    setup(start(row), offered);
    expect(document.querySelector('[data-dock-bar="ghost"]')).toBeNull();
    // The slot holds the host the bar is drawn into, and the host holds nothing.
    const slot = document.querySelector('[data-dock-bar="nil"]')!;
    expect(slot.children).toHaveLength(1);
    expect(slot.firstElementChild).toHaveAttribute('data-dock-host', 'nil');
    expect(slot.firstElementChild).toBeEmptyDOMElement();
  });

  it('keeps its place while a drag reorders the bars drawn round it', () => {
    const onChange = setup(start(row), offered);
    press(handle('File'), [50, 15], [[60, 15], [160, 15]]);
    expect(wrapper('shape')).toHaveAttribute('data-dock-drop', 'before');
    release([160, 15]);
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['ghost', 'view', 'nil', 'file', 'shape']]);
  });

  it('is stepped over by Alt+arrows, and left out of what a move announces', () => {
    const onChange = setup(start(row), offered);
    act(() => void fireEvent.keyDown(handle('File'), { key: 'ArrowRight', altKey: true }));
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['ghost', 'view', 'nil', 'file', 'shape']]);
    expect(document.querySelector('[data-dock-announce]')).toHaveTextContent('File toolbar, top dock, row 1, position 2 of 3');
  });

  it('leaves a row it alone sits in out of the row a move announces', () => {
    setup(start([['ghost'], ['file', 'view']]), [bars[0]!, bars[1]!, ghost]);
    act(() => void fireEvent.keyDown(handle('File'), { key: 'ArrowRight', altKey: true }));
    expect(document.querySelector('[data-dock-announce]')).toHaveTextContent('File toolbar, top dock, row 1, position 2 of 2');
  });
});

describe('a bar drawn as a menu button', () => {
  const MENU = { name: 'Tools', as: 'menu', children: {} } as const;
  const tools = bar('tools', { render: () => <BarMenu label="Tools" schema={MENU} values={() => undefined} /> });
  const offered = [bars[0]!, bars[1]!, tools];

  it('has one handle, before its button', () => {
    setup(start([['file', 'tools']]), offered);
    const handles = screen.getAllByRole('button', { name: 'Move Tools toolbar' });
    expect(handles).toHaveLength(1);
    expect(handles[0]).toHaveAttribute('data-bar-lead');
    expect(handles[0]!.nextElementSibling).toBe(screen.getByRole('button', { name: 'Tools' }));
  });

  it('moves by a drag on its handle', () => {
    const onChange = setup(start([['file', 'view', 'tools']]), offered);
    press(handle('Tools'), [250, 15], [[240, 15], [40, 15]]);
    release([40, 15]);
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['tools', 'file', 'view']]);
  });

  it('moves by Alt+arrows on its handle', () => {
    const onChange = setup(start([['tools', 'file', 'view']]), offered);
    act(() => void fireEvent.keyDown(handle('Tools'), { key: 'ArrowRight', altKey: true }));
    expect(onChange.mock.calls[0]![0].docks.top).toEqual([['file', 'tools', 'view']]);
  });
});

describe('a bar nested inside a docked bar', () => {
  it('draws no handle of its own', () => {
    const nested: BarNode = {
      kind: 'opens',
      path: 'more',
      name: 'More things',
      body: () => (
        <Bar label="Inner" lead="label">{barNodeChildren([{ kind: 'cell', path: 'x', content: <button type="button">x</button> }], { cells: () => [] })}</Bar>
      ),
    };
    setup(start([['outer']]), [bar('outer', {}, [nested])]);
    fireEvent.click(screen.getByRole('button', { name: 'More things' }));
    expect(screen.getByRole('toolbar', { name: 'Inner' })).toBeInTheDocument();
    // The open popover hides the rest of the page from assistive tech, so the handles are counted hidden or not.
    expect(screen.getAllByRole('button', { name: /^Move .* toolbar$/, hidden: true })).toHaveLength(1);
  });
});
