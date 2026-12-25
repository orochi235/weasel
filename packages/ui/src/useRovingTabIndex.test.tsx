import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, act, screen } from '@testing-library/react';
import { useRovingTabIndex, type UseRovingTabIndexOptions } from './useRovingTabIndex';

type BarProps = UseRovingTabIndexOptions & {
  items?: readonly { label: string; disabled?: boolean; ariaDisabled?: boolean }[];
};

function Bar({ items: list = items, ...options }: BarProps) {
  const roving = useRovingTabIndex(options);
  return (
    <div ref={roving.rootRef} onKeyDown={roving.onKeyDown} role="toolbar">
      {list.map((item) => (
        <button
          key={item.label}
          type="button"
          disabled={item.disabled}
          aria-disabled={item.ariaDisabled ? 'true' : undefined}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

const items = [{ label: 'a' }, { label: 'b' }, { label: 'c' }];

function renderBar(props: BarProps = {}) {
  const view = render(<Bar {...props} />);
  const segs = view.container.querySelectorAll<HTMLButtonElement>('button');
  return Object.assign(segs, { view });
}

const tabIndexes = (segs: ArrayLike<HTMLElement>) => Array.from(segs, (b) => b.tabIndex);

function press(el: HTMLElement, key: string): KeyboardEvent {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
}

describe('useRovingTabIndex — tab stop', () => {
  it('puts the first enabled item in the tab order and nothing else', () => {
    expect(tabIndexes(renderBar())).toEqual([0, -1, -1]);
  });

  it('skips a disabled first item', () => {
    const segs = renderBar({ items: [{ label: 'a', disabled: true }, { label: 'b' }, { label: 'c' }] });
    expect(tabIndexes(segs)).toEqual([-1, 0, -1]);
  });

  it('honors an explicit tabStopIndex', () => {
    expect(tabIndexes(renderBar({ tabStopIndex: 2 }))).toEqual([-1, -1, 0]);
  });

  it('falls back to the first enabled item when tabStopIndex is disabled', () => {
    const segs = renderBar({ tabStopIndex: 2, items: [{ label: 'a' }, { label: 'b' }, { label: 'c', disabled: true }] });
    expect(tabIndexes(segs)).toEqual([0, -1, -1]);
  });

  it('leaves the bar out of the tab order when every item is disabled', () => {
    const segs = renderBar({ items: items.map((it) => ({ ...it, disabled: true })) });
    expect(tabIndexes(segs)).toEqual([-1, -1, -1]);
  });

  it('follows focus, so a clicked or focused item keeps the stop after focus leaves', () => {
    const segs = renderBar();
    act(() => segs[2].focus());
    expect(tabIndexes(segs)).toEqual([-1, -1, 0]);
    act(() => segs[2].blur());
    expect(tabIndexes(segs)).toEqual([-1, -1, 0]);
  });

  it('returns a controlled stop to tabStopIndex once focus leaves the bar', () => {
    const segs = renderBar({ tabStopIndex: 0 });
    act(() => segs[2].focus());
    // While focus is inside, the focused item is the stop, so Shift+Tab leaves.
    expect(tabIndexes(segs)).toEqual([-1, -1, 0]);
    act(() => segs[2].blur());
    expect(tabIndexes(segs)).toEqual([0, -1, -1]);
  });

  it('moves the stop off an item that becomes disabled without the bar re-rendering', async () => {
    const segs = renderBar();
    await act(async () => {
      segs[0].disabled = true;
    });
    expect(tabIndexes(segs)).toEqual([-1, 0, -1]);
  });

  it('leaves items of a nested roving container to that container', () => {
    function Outer() {
      const outer = useRovingTabIndex();
      return (
        <div ref={outer.rootRef} onKeyDown={outer.onKeyDown}>
          <button type="button">x</button>
          <Bar />
        </div>
      );
    }
    const { container } = render(<Outer />);
    const all = container.querySelectorAll<HTMLButtonElement>('button');
    // x is the outer stop; a is the inner one.
    expect(tabIndexes(all)).toEqual([0, 0, -1, -1]);
  });
});

describe('a roving container nested in another of the same items', () => {
  /** A container of three items, the middle one a container of three itself. */
  function Roving({ name, nested }: { name: string; nested?: boolean }) {
    const rove = useRovingTabIndex({ itemSelector: '[data-i]' });
    return (
      <div ref={rove.rootRef} onKeyDown={rove.onKeyDown} data-i="1" data-testid={name}>
        <button type="button" data-i="0">{`${name} 0`}</button>
        {nested ? <Roving name="inner" /> : <button type="button" data-i="1">{`${name} 1`}</button>}
        <button type="button" data-i="2">{`${name} 2`}</button>
      </div>
    );
  }

  it('is one item of the outer, which steps onto it and past what is in it', () => {
    render(<Roving name="outer" nested />);
    const [first, last] = [screen.getByText('outer 0'), screen.getByText('outer 2')];
    const inner = screen.getByTestId('inner');
    act(() => first.focus());
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    expect(inner).toHaveFocus();
    fireEvent.keyDown(inner, { key: 'ArrowRight' });
    expect(last).toHaveFocus();
    expect(tabIndexes([first, inner, last] as never)).toEqual([-1, -1, 0]);
  });

  it('keeps its own arrows and tab stop', () => {
    render(<Roving name="outer" nested />);
    const own = [0, 1, 2].map((i) => screen.getByText(`inner ${i}`));
    act(() => own[1]!.focus());
    fireEvent.keyDown(own[1]!, { key: 'ArrowRight' });
    expect(own[2]).toHaveFocus();
    expect(tabIndexes(own as never)).toEqual([-1, -1, 0]);
    expect(screen.getByText('outer 0').tabIndex).toBe(0);
    fireEvent.keyDown(own[2]!, { key: 'ArrowRight' });
    expect(own[0]).toHaveFocus();
  });
});

describe('useRovingTabIndex — arrow navigation', () => {
  it('moves focus forward and backward on both axes by default', () => {
    const segs = renderBar();
    fireEvent.keyDown(segs[0], { key: 'ArrowRight' });
    expect(document.activeElement).toBe(segs[1]);
    fireEvent.keyDown(segs[1], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(segs[2]);
    fireEvent.keyDown(segs[2], { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(segs[1]);
    fireEvent.keyDown(segs[1], { key: 'ArrowUp' });
    expect(document.activeElement).toBe(segs[0]);
  });

  it('moves the tab stop with focus', () => {
    const segs = renderBar();
    fireEvent.keyDown(segs[0], { key: 'ArrowRight' });
    expect(tabIndexes(segs)).toEqual([-1, 0, -1]);
  });

  it('wraps at both ends', () => {
    const segs = renderBar();
    fireEvent.keyDown(segs[0], { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(segs[2]);
    fireEvent.keyDown(segs[2], { key: 'ArrowRight' });
    expect(document.activeElement).toBe(segs[0]);
  });

  it('skips disabled items', () => {
    const segs = renderBar({ items: [{ label: 'a' }, { label: 'b', disabled: true }, { label: 'c' }] });
    fireEvent.keyDown(segs[0], { key: 'ArrowRight' });
    expect(document.activeElement).toBe(segs[2]);
  });

  it('passes over an item that is hidden or not drawn, and never gives it the tab stop', () => {
    const segs = renderBar({ items: [{ label: 'a' }, { label: 'b' }, { label: 'c' }, { label: 'd' }], tabStopIndex: 1 });
    segs[1]!.hidden = true;
    segs[2]!.style.display = 'none';
    act(() => segs[0]!.focus());
    const onNavigate = vi.fn();
    segs.view.rerender(<Bar items={[{ label: 'a' }, { label: 'b' }, { label: 'c' }, { label: 'd' }]} tabStopIndex={1} onNavigate={onNavigate} />);
    fireEvent.keyDown(segs[0]!, { key: 'ArrowRight' });
    expect(onNavigate).toHaveBeenCalledWith(3);
    expect(document.activeElement).toBe(segs[3]);
    act(() => segs[3]!.blur());
    expect(tabIndexes(segs)).toEqual([0, -1, -1, -1]);
  });

  it("skips aria-disabled items under 'skip', which stay focusable", () => {
    const segs = renderBar({ disabled: 'skip', items: [{ label: 'a' }, { label: 'b', ariaDisabled: true }, { label: 'c' }] });
    fireEvent.keyDown(segs[0], { key: 'ArrowRight' });
    expect(document.activeElement).toBe(segs[2]);
  });

  it('Home and End go to the first and last enabled item', () => {
    const segs = renderBar({ items: [{ label: 'a' }, { label: 'b' }, { label: 'c', disabled: true }] });
    fireEvent.keyDown(segs[0], { key: 'End' });
    expect(document.activeElement).toBe(segs[1]);
    fireEvent.keyDown(segs[1], { key: 'Home' });
    expect(document.activeElement).toBe(segs[0]);
  });

  it('reports the destination to onNavigate before focus moves', () => {
    let focusedAtCall: Element | null = null;
    const onNavigate = vi.fn(() => {
      focusedAtCall = document.activeElement;
    });
    const segs = renderBar({ onNavigate });
    act(() => segs[0].focus());
    fireEvent.keyDown(segs[0], { key: 'ArrowRight' });
    expect(onNavigate).toHaveBeenCalledWith(1);
    expect(focusedAtCall).toBe(segs[0]);
  });

  it('indexes onNavigate over every item, disabled ones included', () => {
    const onNavigate = vi.fn();
    const segs = renderBar({ items: [{ label: 'a' }, { label: 'b', disabled: true }, { label: 'c' }], onNavigate });
    fireEvent.keyDown(segs[0], { key: 'ArrowRight' });
    expect(onNavigate).toHaveBeenCalledWith(2);
  });

  it('does nothing when the only enabled item is the focused one', () => {
    const onNavigate = vi.fn();
    const segs = renderBar({
      items: [{ label: 'a' }, { label: 'b', disabled: true }, { label: 'c', disabled: true }],
      onNavigate,
    });
    const e = press(segs[0], 'ArrowRight');
    expect(onNavigate).not.toHaveBeenCalled();
    expect(e.defaultPrevented).toBe(false);
  });

  it('leaves an arrow, Home, or End held with a modifier to the browser and the item', () => {
    const segs = renderBar();
    act(() => segs[1]!.focus());
    for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const) {
      for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) {
        const e = new KeyboardEvent('keydown', { key, [mod]: true, bubbles: true, cancelable: true });
        segs[1]!.dispatchEvent(e);
        expect(e.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(segs[1]);
      }
    }
  });

  it('leaves other keys to the browser', () => {
    expect(press(renderBar()[0], 'Tab').defaultPrevented).toBe(false);
  });

  it('ignores keys from a focused element that is not an item', () => {
    function WithField() {
      const roving = useRovingTabIndex();
      return (
        <div ref={roving.rootRef} onKeyDown={roving.onKeyDown}>
          <button type="button">a</button>
          <input aria-label="size" />
          <button type="button">b</button>
        </div>
      );
    }
    const { container } = render(<WithField />);
    const field = container.querySelector('input')!;
    act(() => field.focus());
    const e = press(field, 'ArrowRight');
    expect(e.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(field);
  });
});

describe('useRovingTabIndex — orientation', () => {
  it('walks only Left/Right when horizontal, leaving Up/Down to the page', () => {
    const segs = renderBar({ orientation: 'horizontal' });
    fireEvent.keyDown(segs[0], { key: 'ArrowRight' });
    expect(document.activeElement).toBe(segs[1]);
    expect(press(segs[1], 'ArrowDown').defaultPrevented).toBe(false);
    expect(press(segs[1], 'ArrowUp').defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(segs[1]);
  });

  it('walks only Down/Up when vertical, wrapping at both ends', () => {
    const segs = renderBar({ orientation: 'vertical' });
    fireEvent.keyDown(segs[0], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(segs[1]);
    fireEvent.keyDown(segs[1], { key: 'ArrowUp' });
    expect(document.activeElement).toBe(segs[0]);
    fireEvent.keyDown(segs[0], { key: 'ArrowUp' });
    expect(document.activeElement).toBe(segs[2]);
    fireEvent.keyDown(segs[2], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(segs[0]);
    expect(press(segs[0], 'ArrowRight').defaultPrevented).toBe(false);
    expect(press(segs[0], 'ArrowLeft').defaultPrevented).toBe(false);
  });

  it('keeps Home and End on either axis', () => {
    for (const orientation of ['horizontal', 'vertical'] as const) {
      const segs = renderBar({ orientation });
      fireEvent.keyDown(segs[1], { key: 'End' });
      expect(document.activeElement).toBe(segs[2]);
      fireEvent.keyDown(segs[2], { key: 'Home' });
      expect(document.activeElement).toBe(segs[0]);
      segs.view.unmount();
    }
  });

  it('does nothing in an empty container', () => {
    function Empty() {
      const roving = useRovingTabIndex();
      return <div ref={roving.rootRef} onKeyDown={roving.onKeyDown} tabIndex={-1} />;
    }
    const { container } = render(<Empty />);
    expect(press(container.firstElementChild as HTMLElement, 'ArrowRight').defaultPrevented).toBe(false);
  });
});

describe('useRovingTabIndex — item selector', () => {
  it('counts only the elements itemSelector matches', () => {
    function Mixed() {
      const roving = useRovingTabIndex({ itemSelector: '.seg' });
      return (
        <div ref={roving.rootRef} onKeyDown={roving.onKeyDown}>
          <button type="button" className="seg">a</button>
          <button type="button">other</button>
          <button type="button" className="seg">b</button>
        </div>
      );
    }
    const { container } = render(<Mixed />);
    const [a, , b] = container.querySelectorAll<HTMLButtonElement>('button');
    fireEvent.keyDown(a, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(b);
  });
});

describe('useRovingTabIndex — activation', () => {
  it('Space and Enter call onAction with the keypress and suppress the native click', () => {
    const onAction = vi.fn();
    const segs = renderBar({ onAction });
    const space = press(segs[1], ' ');
    expect(onAction).toHaveBeenCalledWith(1, expect.objectContaining({ key: ' ' }));
    expect(space.defaultPrevented).toBe(true);
    fireEvent.keyDown(segs[2], { key: 'Enter' });
    expect(onAction).toHaveBeenLastCalledWith(2, expect.objectContaining({ key: 'Enter' }));
  });

  it('leaves Space and Enter alone without onAction, so a button clicks normally', () => {
    expect(press(renderBar()[1], ' ').defaultPrevented).toBe(false);
  });
});

describe('useRovingTabIndex — columns', () => {
  function Grid(props: UseRovingTabIndexOptions & { groups: readonly (readonly string[])[] }) {
    const { groups, ...options } = props;
    const roving = useRovingTabIndex(options);
    return (
      <div ref={roving.rootRef} onKeyDown={roving.onKeyDown} role="toolbar">
        {groups.map((g) => (
          <div key={g[0]} role="group">
            {g.map((label) => <button key={label} type="button">{label}</button>)}
          </div>
        ))}
      </div>
    );
  }
  const byName = (name: string) =>
    Array.from(document.querySelectorAll('button')).find((b) => b.textContent === name)!;

  it('moves Up and Down by the column count', () => {
    render(<Grid columns={3} groups={[['a', 'b', 'c', 'd', 'e', 'f']]} />);
    fireEvent.keyDown(byName('b'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(byName('e'));
    fireEvent.keyDown(byName('e'), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(byName('b'));
    fireEvent.keyDown(byName('b'), { key: 'ArrowRight' });
    expect(document.activeElement).toBe(byName('c'));
  });

  it('starts each group on a row of its own when groupSelector names them', () => {
    // a b c
    // d
    // e f
    render(<Grid columns={3} groupSelector='[role="group"]' groups={[['a', 'b', 'c', 'd'], ['e', 'f']]} />);
    fireEvent.keyDown(byName('b'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(byName('d'));
    // Down again keeps b's column, past the short row.
    fireEvent.keyDown(byName('d'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(byName('f'));
    fireEvent.keyDown(byName('c'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(byName('d'));
    // Arrived at d another way, Down reads d's own column.
    act(() => byName('a').focus());
    act(() => byName('d').focus());
    fireEvent.keyDown(byName('d'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(byName('e'));
  });

  it('rows a fractional column count as the grid draws it, its whole part across', () => {
    render(<Grid columns={2.5} groups={[['a', 'b', 'c', 'd', 'e']]} />);
    fireEvent.keyDown(byName('a'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(byName('c'));
  });

  it('brings Down then Up back to the item it left over a stretched last row', () => {
    // a b c d
    // e  f  g   <- stretched: f sits under b and c equally
    render(<Grid columns={4} lastRow="fill" groups={[['a', 'b', 'c', 'd', 'e', 'f', 'g']]} />);
    act(() => byName('c').focus());
    fireEvent.keyDown(byName('c'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(byName('f'));
    fireEvent.keyDown(byName('f'), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(byName('c'));
  });

  it('lets go of the column when focus arrives another way or the walk turns', () => {
    render(<Grid columns={4} lastRow="fill" groups={[['a', 'b', 'c', 'd', 'e', 'f', 'g']]} />);
    act(() => byName('c').focus());
    fireEvent.keyDown(byName('c'), { key: 'ArrowDown' });
    act(() => byName('b').focus());
    act(() => byName('f').focus());
    fireEvent.keyDown(byName('f'), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(byName('b'));
    act(() => byName('c').focus());
    fireEvent.keyDown(byName('c'), { key: 'ArrowDown' });
    fireEvent.keyDown(byName('f'), { key: 'ArrowRight' });
    fireEvent.keyDown(byName('g'), { key: 'ArrowLeft' });
    fireEvent.keyDown(byName('f'), { key: 'ArrowUp' });
    expect(document.activeElement).toBe(byName('b'));
  });

  it('leaves Up and Down to the page at the edges', () => {
    render(<Grid columns={2} groups={[['a', 'b', 'c']]} />);
    expect(press(byName('a'), 'ArrowUp').defaultPrevented).toBe(false);
    expect(press(byName('c'), 'ArrowDown').defaultPrevented).toBe(false);
  });
});
