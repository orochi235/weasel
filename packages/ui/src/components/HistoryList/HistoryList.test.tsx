import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { HistoryList } from './HistoryList';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** Gives `box` a 50px window at the top of the page and puts every row 2 it will hold at 100px, below it. */
function placeRowTwoBelow(box: HTMLElement): void {
  for (const [k, v] of Object.entries({ offsetWidth: 100, offsetHeight: 50, clientHeight: 50 })) Object.defineProperty(box, k, { value: v });
  box.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 50 });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(20);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return DOMRect.fromRect({ x: 0, y: this.dataset.rowIndex === '2' ? 100 : 0, width: 100, height: 20 });
  });
}

const ENTRIES = [
  { id: '__initial__', label: 'Initial' },
  { id: '1', label: 'Draw rect' },
  { id: '2', label: 'Fill' },
];

describe('HistoryList', () => {
  it('is a single-select listbox with the current state selected', () => {
    render(<HistoryList entries={ENTRIES} current={1} onJump={() => {}} />);
    expect(screen.getByRole('listbox', { name: 'History' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Draw rect' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('option', { name: 'Fill' })).toHaveAttribute('aria-selected', 'false');
  });

  it('jumps to a clicked entry', () => {
    const onJump = vi.fn();
    render(<HistoryList entries={ENTRIES} current={2} onJump={onJump} />);
    fireEvent.click(screen.getByRole('option', { name: 'Initial' }));
    expect(onJump).toHaveBeenCalledWith(0);
  });

  it('jumps from the keyboard: arrows move, Enter jumps', () => {
    const onJump = vi.fn();
    render(<HistoryList entries={ENTRIES} current={2} onJump={onJump} />);
    const fill = screen.getByRole('option', { name: 'Fill' });
    expect(fill.tabIndex).toBe(0);
    act(() => fill.focus());
    fireEvent.keyDown(fill, { key: 'ArrowUp' });
    expect(onJump).not.toHaveBeenCalled();
    const draw = screen.getByRole('option', { name: 'Draw rect' });
    expect(draw).toHaveFocus();
    fireEvent.keyDown(draw, { key: 'Enter' });
    expect(onJump).toHaveBeenCalledWith(1);
  });

  it('jumps nowhere while disabled, and says why', () => {
    const onJump = vi.fn();
    const list = (disabled: boolean) => (
      <HistoryList entries={ENTRIES} current={2} onJump={onJump} disabled={disabled} disabledReason="Finish the edit first" />
    );
    const view = render(list(true));
    const draw = screen.getByRole('option', { name: 'Draw rect' });
    expect(draw).toHaveAttribute('aria-disabled', 'true');
    expect(draw).toHaveAccessibleDescription('Finish the edit first');
    fireEvent.click(draw);
    act(() => draw.focus());
    fireEvent.keyDown(draw, { key: 'Enter' });
    expect(onJump).not.toHaveBeenCalled();

    view.rerender(list(false));
    expect(draw).not.toHaveAttribute('aria-disabled');
    fireEvent.click(draw);
    expect(onJump.mock.calls).toEqual([[1]]);
  });

  it('dims the redoable entries', () => {
    render(<HistoryList entries={ENTRIES} current={0} onJump={() => {}} />);
    expect(screen.getByRole('option', { name: 'Fill' }).className).toMatch(/muted/);
    expect(screen.getByRole('option', { name: 'Initial' }).className).not.toMatch(/muted/);
  });

  it('scrolls the current entry into view in its own px when an ancestor draws the list at twice its size', () => {
    const view = render(<HistoryList entries={ENTRIES} current={0} onJump={() => {}} />);
    const box = view.container.firstElementChild as HTMLElement;
    const row = box.querySelector<HTMLElement>('[data-row-index="2"]')!;
    for (const [k, v] of Object.entries({ offsetWidth: 100, offsetHeight: 50, clientHeight: 50 })) Object.defineProperty(box, k, { value: v });
    Object.defineProperty(row, 'offsetHeight', { value: 20 });
    box.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 200, height: 100 });
    row.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 200, width: 200, height: 40 });
    view.rerender(<HistoryList entries={ENTRIES} current={2} onJump={() => {}} />);
    expect(box.scrollTop).toBe(70);
  });

  it('scrolls to its own current row, not an element marked the same inside an earlier label', () => {
    const entries = [
      { id: 'a', label: <span data-row-index="2">nested</span> },
      ...ENTRIES.slice(1),
    ];
    const view = render(<HistoryList entries={entries} current={0} onJump={() => {}} />);
    const box = view.container.firstElementChild as HTMLElement;
    for (const [k, v] of Object.entries({ offsetWidth: 100, offsetHeight: 50, clientHeight: 50 })) Object.defineProperty(box, k, { value: v });
    box.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 100, height: 50 });
    for (const el of box.querySelectorAll<HTMLElement>('[data-row-index="2"]')) {
      const own = el.getAttribute('role') === 'option';
      Object.defineProperty(el, 'offsetHeight', { value: 20 });
      el.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: own ? 100 : 0, width: 100, height: 20 });
    }
    view.rerender(<HistoryList entries={entries} current={2} onJump={() => {}} />);
    expect(box.scrollTop).toBe(70);
  });

  it('scrolls the current row back into view when the entries are replaced by as many others', () => {
    const view = render(<HistoryList entries={ENTRIES} current={2} onJump={() => {}} />);
    const box = view.container.firstElementChild as HTMLElement;
    placeRowTwoBelow(box);
    const other = ENTRIES.map((e) => ({ ...e, id: `other-${e.id}` }));
    view.rerender(<HistoryList entries={other} current={2} onJump={() => {}} />);
    expect(box.scrollTop).toBe(70);
  });

  it('scrolls the current row back into view when the box or its rows change size', () => {
    const resized: (() => void)[] = [];
    const observed: Element[] = [];
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { resized.push(callback); }
      observe(el: Element) { observed.push(el); }
      disconnect() {}
    });
    try {
      const view = render(<HistoryList entries={ENTRIES} current={2} onJump={() => {}} />);
      const box = view.container.firstElementChild as HTMLElement;
      expect(observed).toEqual([box, ...box.querySelectorAll('[data-row-index]')]);
      placeRowTwoBelow(box);
      expect(box.scrollTop).toBe(0);
      act(() => resized.at(-1)!());
      expect(box.scrollTop).toBe(70);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('scrolls the current row back into view when rows trade heights and the list keeps its size', () => {
    const resized: (() => void)[] = [];
    const observed: Element[] = [];
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: () => void) { resized.push(callback); }
      observe(el: Element) { observed.push(el); }
      disconnect() {}
    });
    try {
      const view = render(<HistoryList entries={ENTRIES} current={2} onJump={() => {}} />);
      const box = view.container.firstElementChild as HTMLElement;
      const row = box.querySelector('[data-row-index="2"]')!;
      expect(observed).toContain(row);
      placeRowTwoBelow(box);
      // Rows above it grew as much as rows below shrank, so only the rows' own observations report it.
      act(() => resized.at(-1)!());
      expect(box.scrollTop).toBe(70);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('reveals nothing in an empty history, whatever its empty state marks', () => {
    const view = render(<HistoryList entries={[]} current={0} onJump={() => {}} empty={<ul><li data-row-index={0}>Draw to begin</li></ul>} />);
    const box = view.container.firstElementChild as HTMLElement;
    placeRowTwoBelow(box);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(DOMRect.fromRect({ x: 0, y: 100, width: 100, height: 20 }));
    view.rerender(<HistoryList entries={[]} current={1} onJump={() => {}} empty={<ul><li data-row-index={1}>Draw to begin</li></ul>} />);
    expect(box.scrollTop).toBe(0);
  });

  it('takes a name of its own', () => {
    render(<HistoryList entries={ENTRIES} current={0} onJump={() => {}} aria-label="Undo steps" />);
    expect(screen.getByRole('listbox', { name: 'Undo steps' })).toBeInTheDocument();
  });

  it('shows its empty state when there are no entries', () => {
    render(<HistoryList entries={[]} current={0} onJump={() => {}} empty="Nothing yet" />);
    expect(screen.getByText('Nothing yet')).toBeInTheDocument();
  });
});
