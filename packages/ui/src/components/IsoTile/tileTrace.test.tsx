import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { describe, expect, it, vi } from 'vitest';
import { TileShelf, type TileShelfProps } from './TileShelf';
import { TileStacks } from './TileStacks';
import { useTileTrace, type TileTrace } from './tileTrace';

const KEYS = ['a', 'b', 'c'];
const COLUMNS = [KEYS.map((key) => ({ key }))];
const GROUPS = [{ key: 'g', label: 'g', items: KEYS.map((key) => ({ key })) }];
const pick = () => {};

/** Stacks and a shelf holding the same keys on one trace. */
function Shared({ onTrace, shelf = true }: { onTrace?: (key: string | null) => void; shelf?: boolean }) {
  const trace = useTileTrace();
  return (
    <>
      <TileStacks aria-label="stacks" columns={COLUMNS} trace={trace} onPick={pick} onTrace={onTrace} />
      {shelf && <TileShelf aria-label="shelf" groups={GROUPS} trace={trace} onPick={pick} />}
    </>
  );
}

const tile = (chart: string, key: string): Element =>
  [...screen.getByRole('group', { name: chart }).querySelectorAll('[role="button"]')].find((t) => t.getAttribute('aria-label') === key)!;
const shown = (chart: string): string[] => KEYS.filter((key) => tile(chart, key).hasAttribute('data-traced'));

describe('a trace shared between charts', () => {
  it('lights a hovered key in every chart', () => {
    render(<Shared />);
    fireEvent.pointerEnter(tile('stacks', 'a'));
    expect([shown('stacks'), shown('shelf')]).toEqual([['a'], ['a']]);
  });

  it('falls back to a tile focused in one chart when a hover in the other ends', () => {
    render(<Shared />);
    fireEvent.focus(tile('stacks', 'a'));
    fireEvent.pointerEnter(tile('shelf', 'b'));
    expect(shown('stacks')).toEqual(['b']);
    fireEvent.pointerLeave(tile('shelf', 'b'));
    expect([shown('stacks'), shown('shelf')]).toEqual([['a'], ['a']]);
  });

  it('keeps a tile hovered in one chart traced when focus leaves the other', () => {
    render(<Shared />);
    fireEvent.focus(tile('stacks', 'a'));
    fireEvent.pointerEnter(tile('shelf', 'b'));
    fireEvent.blur(tile('stacks', 'a'));
    expect([shown('stacks'), shown('shelf')]).toEqual([['b'], ['b']]);
  });

  it('holds a hover per pointer, tracing the latest still there', () => {
    render(<Shared />);
    fireEvent.pointerEnter(tile('stacks', 'a'));
    fireEvent.pointerEnter(tile('shelf', 'b'));
    fireEvent.pointerLeave(tile('shelf', 'b'));
    expect(shown('stacks')).toEqual(['a']);
    fireEvent.pointerEnter(tile('shelf', 'b'));
    fireEvent.pointerLeave(tile('stacks', 'a'));
    expect(shown('stacks')).toEqual(['b']);
  });

  it('drops only an unmounted chart\'s claims', () => {
    const { rerender } = render(<Shared />);
    fireEvent.pointerEnter(tile('stacks', 'a'));
    fireEvent.pointerEnter(tile('shelf', 'b'));
    rerender(<Shared shelf={false} />);
    expect(shown('stacks')).toEqual(['a']);
  });

  it('carries a hover over to a trace given while it lasts', () => {
    function Swap({ joined }: { joined: boolean }) {
      const trace = useTileTrace();
      return (
        <>
          <TileStacks aria-label="stacks" columns={COLUMNS} trace={joined ? trace : undefined} onPick={pick} />
          <TileShelf aria-label="shelf" groups={GROUPS} trace={trace} onPick={pick} />
        </>
      );
    }
    const { rerender } = render(<Swap joined={false} />);
    fireEvent.pointerEnter(tile('stacks', 'a'));
    expect(shown('shelf')).toEqual([]);
    rerender(<Swap joined />);
    expect(shown('shelf')).toEqual(['a']);
    fireEvent.pointerLeave(tile('stacks', 'a'));
    expect([shown('stacks'), shown('shelf')]).toEqual([[], []]);
  });
});

describe('a chart given a new trace', () => {
  function Swap({ joined, onTrace }: { joined: boolean; onTrace: (key: string | null) => void }) {
    const trace = useTileTrace();
    return <TileStacks aria-label="stacks" columns={COLUMNS} trace={joined ? trace : undefined} onPick={pick} onTrace={onTrace} />;
  }

  it('last tells onTrace the key the new trace holds when a tile stays hovered across the swap', () => {
    const onTrace = vi.fn();
    const { rerender } = render(<Swap joined={false} onTrace={onTrace} />);
    fireEvent.pointerEnter(tile('stacks', 'a'));
    rerender(<Swap joined onTrace={onTrace} />);
    expect(onTrace).toHaveBeenLastCalledWith('a');
    expect(shown('stacks')).toEqual(['a']);
  });

  it('tells onTrace what a trace it moves to is already tracing', () => {
    function Busy({ joined, onTrace }: { joined: boolean; onTrace: (key: string | null) => void }) {
      const trace = useTileTrace();
      return (
        <>
          <TileStacks aria-label="stacks" columns={COLUMNS} trace={joined ? trace : undefined} onPick={pick} onTrace={onTrace} />
          <TileShelf aria-label="shelf" groups={GROUPS} trace={trace} onPick={pick} />
        </>
      );
    }
    const onTrace = vi.fn();
    const { rerender } = render(<Busy joined={false} onTrace={onTrace} />);
    fireEvent.pointerEnter(tile('shelf', 'b'));
    expect(onTrace).not.toHaveBeenCalled();
    rerender(<Busy joined onTrace={onTrace} />);
    expect(onTrace.mock.calls).toEqual([['b']]);
  });

  it('stays silent mounting onto a trace already tracing a key', () => {
    function Late({ second, onTrace }: { second: boolean; onTrace: (key: string | null) => void }) {
      const trace = useTileTrace();
      return (
        <>
          <TileShelf aria-label="shelf" groups={GROUPS} trace={trace} onPick={pick} />
          {second && <TileStacks aria-label="stacks" columns={COLUMNS} trace={trace} onPick={pick} onTrace={onTrace} />}
        </>
      );
    }
    const onTrace = vi.fn();
    const { rerender } = render(<Late second={false} onTrace={onTrace} />);
    fireEvent.pointerEnter(tile('shelf', 'b'));
    rerender(<Late second onTrace={onTrace} />);
    expect(onTrace).not.toHaveBeenCalled();
  });
});

describe('a chart\'s own trace', () => {
  const shelf = (props: Partial<TileShelfProps>): ReactNode => <TileShelf aria-label="shelf" groups={GROUPS} onPick={pick} {...props} />;

  it('notifies once for a key both hovered and focused', () => {
    const onTrace = vi.fn();
    render(shelf({ onTrace }));
    fireEvent.pointerEnter(tile('shelf', 'a'));
    fireEvent.focus(tile('shelf', 'a'));
    fireEvent.pointerLeave(tile('shelf', 'a'));
    expect(onTrace.mock.calls).toEqual([['a']]);
    fireEvent.blur(tile('shelf', 'a'));
    expect(onTrace.mock.calls).toEqual([['a'], [null]]);
  });

  it('shows what is hovered now once `traced` is no longer given', () => {
    const { rerender } = render(shelf({}));
    fireEvent.pointerEnter(tile('shelf', 'a'));
    rerender(shelf({ traced: null }));
    expect(shown('shelf')).toEqual([]);
    fireEvent.pointerLeave(tile('shelf', 'a'));
    rerender(shelf({}));
    expect(shown('shelf')).toEqual([]);
  });

  it('traces the tile that takes focus as the focused one is removed', () => {
    function Successor({ keys }: { keys: string[] }) {
      const root = useRef<HTMLDivElement>(null);
      useLayoutEffect(() => { root.current!.querySelector<SVGGElement>('[role="button"]')!.focus(); }, [keys]);
      return <div ref={root}>{shelf({ groups: [{ key: 'g', label: 'g', items: keys.map((key) => ({ key })) }] })}</div>;
    }
    const { rerender } = render(<Successor keys={['a', 'b', 'c']} />);
    expect(shown('shelf')).toEqual(['a']);
    act(() => rerender(<Successor keys={['b', 'c']} />));
    expect(document.activeElement?.getAttribute('aria-label')).toBe('b');
    expect(tile('shelf', 'b').hasAttribute('data-traced')).toBe(true);
  });

  it('notifies of the release when it unmounts while hovered', () => {
    const onTrace = vi.fn();
    const { unmount } = render(shelf({ onTrace }));
    fireEvent.pointerEnter(tile('shelf', 'a'));
    unmount();
    expect(onTrace.mock.calls).toEqual([['a'], [null]]);
  });
});

describe('a trace\'s subscribers', () => {
  const traceOf = () => renderHook(() => useTileTrace()).result.current;

  it('tell each subscriber a key once when a subscriber moves the trace and back while others are told', () => {
    const trace = traceOf();
    let previewed = false;
    trace.subscribe((key) => {
      if (key !== 'a' || previewed) return;
      previewed = true;
      trace.claim('hover', 'b')();
    });
    const heard: (string | null)[] = [];
    trace.subscribe((key) => heard.push(key));
    trace.claim('hover', 'a');
    expect(heard).toEqual(['b', 'a']);
  });

  it('skip a subscriber unsubscribed by an earlier one during the same change', () => {
    const trace = traceOf();
    const later = vi.fn();
    let off = (): void => {};
    trace.subscribe(() => off());
    off = trace.subscribe(later);
    trace.claim('hover', 'a');
    expect(later).not.toHaveBeenCalled();
  });

  it('tell a function subscribed twice once, until both subscriptions end', () => {
    const trace = traceOf();
    const listener = vi.fn();
    const first = trace.subscribe(listener);
    const second = trace.subscribe(listener);
    const release = trace.claim('hover', 'a');
    first();
    release();
    second();
    trace.claim('hover', 'b');
    expect(listener.mock.calls).toEqual([['a'], [null]]);
  });

  it('hand back the claim\'s release when a subscriber throws', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const trace = traceOf();
    trace.subscribe(() => { throw new Error('boom'); });
    const release = trace.claim('hover', 'a');
    release();
    expect(trace.current()).toBeNull();
    error.mockRestore();
  });
});

describe('a tile\'s holders', () => {
  const shelf = (props: Partial<TileShelfProps>): ReactNode => <TileShelf aria-label="shelf" groups={GROUPS} onPick={pick} {...props} />;

  it.each([[1, 2], [2, 1]])('keeps a tile traced while a second pointer is over it, pointer %i leaving first', (first, second) => {
    render(shelf({}));
    fireEvent.pointerEnter(tile('shelf', 'a'), { pointerId: 1 });
    fireEvent.pointerEnter(tile('shelf', 'a'), { pointerId: 2 });
    fireEvent.pointerLeave(tile('shelf', 'a'), { pointerId: first });
    expect(shown('shelf')).toEqual(['a']);
    fireEvent.pointerLeave(tile('shelf', 'a'), { pointerId: second });
    expect(shown('shelf')).toEqual([]);
  });

  it('lets go of every pointer\'s claim when it unmounts', () => {
    function Host() {
      const trace = useTileTrace();
      const [on, setOn] = useState(true);
      return (
        <>
          <button type="button" onClick={() => setOn(false)}>drop</button>
          {on && <TileShelf aria-label="shelf" groups={GROUPS} trace={trace} onPick={pick} />}
          <TileStacks aria-label="stacks" columns={COLUMNS} trace={trace} onPick={pick} />
        </>
      );
    }
    render(<Host />);
    fireEvent.pointerEnter(tile('shelf', 'a'), { pointerId: 1 });
    fireEvent.pointerEnter(tile('shelf', 'a'), { pointerId: 2 });
    fireEvent.click(screen.getByRole('button', { name: 'drop' }));
    expect(shown('stacks')).toEqual([]);
  });

  it('lets go of a hovered tile removed synchronously from inside onTrace', () => {
    let shared: TileTrace | undefined;
    function Filtered() {
      const trace = useTileTrace();
      shared = trace;
      const [keys, setKeys] = useState(KEYS);
      const onTrace = (key: string | null) => {
        if (key === 'b') flushSync(() => setKeys((k) => k.filter((x) => x !== 'b')));
      };
      return <TileShelf aria-label="shelf" trace={trace} onTrace={onTrace} onPick={pick}
        groups={[{ key: 'g', label: 'g', items: keys.map((key) => ({ key })) }]} />;
    }
    render(<Filtered />);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    act(() => { fireEvent.pointerEnter(tile('shelf', 'b')); });
    error.mockRestore();
    expect(shared!.current()).toBeNull();
  });

  it.each(['blur', 'unmount'])('releases a focus claim made inside its own release\'s notification on a later %s', (end) => {
    let shared: TileTrace | undefined;
    function Refocus({ on }: { on: boolean }) {
      const trace = useTileTrace();
      shared = trace;
      const root = useRef<HTMLDivElement>(null);
      const refocused = useRef(false);
      const onTrace = (key: string | null) => {
        if (key !== null || refocused.current) return;
        refocused.current = true;
        root.current!.querySelector<SVGGElement>('[role="button"]')!.focus();
      };
      return <div ref={root}>{on && <TileShelf aria-label="shelf" groups={GROUPS} trace={trace} onTrace={onTrace} onPick={pick} />}</div>;
    }
    const { rerender } = render(<Refocus on />);
    act(() => (tile('shelf', 'a') as SVGGElement).focus());
    act(() => (tile('shelf', 'a') as SVGGElement).blur());
    expect(shared!.current()).toBe('a');
    if (end === 'blur') act(() => (tile('shelf', 'a') as SVGGElement).blur());
    else rerender(<Refocus on={false} />);
    expect(shared!.current()).toBeNull();
  });
});
