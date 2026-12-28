import { describe, expect, it } from 'vitest';
import { renderHook, render, act } from '@testing-library/react';
import {
  SelectionContextProvider,
  useSelectionContext,
  usePublishSelection,
} from './SelectionContext';
import type { NodeId } from '../vocabulary';
import { Suspense, useEffect, useState, type ReactNode } from 'react';

const asNodeId = (id: string): NodeId => id as NodeId;

const wrap = ({ children }: { children: ReactNode }) => (
  <SelectionContextProvider>{children}</SelectionContextProvider>
);

describe('useSelectionContext', () => {
  it('returns null when no provider is in scope', () => {
    const { result } = renderHook(() => useSelectionContext());
    expect(result.current).toBeNull();
  });

  it('returns an empty selection when no publisher has called yet', () => {
    const { result } = renderHook(() => useSelectionContext(), { wrapper: wrap });
    expect(result.current).not.toBeNull();
    expect(result.current!.selection).toEqual([]);
    expect(result.current!.kinds).toBeUndefined();
  });

  it('reflects published ids through the context', () => {
    const { result } = renderHook(() => useSelectionContext(), { wrapper: wrap });
    act(() => result.current!.publishSelection([asNodeId('a'), asNodeId('b')]));
    expect(result.current!.selection).toEqual(['a', 'b']);
  });

  it('publishes parallel kinds when supplied', () => {
    const { result } = renderHook(() => useSelectionContext(), { wrapper: wrap });
    act(() => result.current!.publishSelection([asNodeId('a'), asNodeId('b')], ['rect', 'path']));
    expect(result.current!.kinds).toEqual(['rect', 'path']);
  });

  it('clears kinds when re-published without them', () => {
    const { result } = renderHook(() => useSelectionContext(), { wrapper: wrap });
    act(() => result.current!.publishSelection([asNodeId('a')], ['rect']));
    expect(result.current!.kinds).toEqual(['rect']);
    act(() => result.current!.publishSelection([asNodeId('a')]));
    expect(result.current!.kinds).toBeUndefined();
  });
});

describe('SelectionContextProvider re-render gating', () => {
  it('does not bump the context value when republished with content-equal ids', () => {
    const { result } = renderHook(() => useSelectionContext(), { wrapper: wrap });
    act(() => result.current!.publishSelection([asNodeId('a'), asNodeId('b')]));
    const valueAfterFirst = result.current;
    const selectionRef = result.current!.selection;
    // Republish with a fresh array reference but identical contents.
    act(() => result.current!.publishSelection([asNodeId('a'), asNodeId('b')]));
    // Selection array reference is preserved (no setState fired) so the
    // context value object is also unchanged — consumers selecting on
    // either reference avoid a re-render.
    expect(result.current).toBe(valueAfterFirst);
    expect(result.current!.selection).toBe(selectionRef);
  });

  it('publishes a change to a reused buffer, and holds what was published until then', () => {
    const { result } = renderHook(() => useSelectionContext(), { wrapper: wrap });
    const ids = [asNodeId('a'), asNodeId('b')];
    const kinds: (string | undefined)[] = ['rect', 'path'];
    act(() => result.current!.publishSelection(ids, kinds));
    ids[1] = asNodeId('c');
    kinds[1] = 'group';
    expect(result.current!.selection).toEqual(['a', 'b']);
    expect(result.current!.kinds).toEqual(['rect', 'path']);
    act(() => result.current!.publishSelection(ids, kinds));
    expect(result.current!.selection).toEqual(['a', 'c']);
    expect(result.current!.kinds).toEqual(['rect', 'group']);
  });

  it('publishes a kind change while the ids stay equal', () => {
    const { result } = renderHook(() => useSelectionContext(), { wrapper: wrap });
    act(() => result.current!.publishSelection([asNodeId('a')], ['rect']));
    act(() => result.current!.publishSelection([asNodeId('a')], ['path']));
    expect(result.current!.kinds).toEqual(['path']);
  });
});

describe('usePublishSelection', () => {
  it('publishes ids into the surrounding provider', () => {
    function Publisher({ ids }: { ids: NodeId[] }) {
      usePublishSelection(ids);
      return null;
    }
    function Reader({ onCtx }: { onCtx: (sel: readonly NodeId[]) => void }) {
      const ctx = useSelectionContext();
      onCtx(ctx?.selection ?? []);
      return null;
    }
    let last: readonly NodeId[] = [];
    const { rerender } = render(
      <SelectionContextProvider>
        <Publisher ids={[asNodeId('x')]} />
        <Reader onCtx={(s) => { last = s; }} />
      </SelectionContextProvider>,
    );
    expect(last).toEqual([asNodeId('x')]);
    rerender(
      <SelectionContextProvider>
        <Publisher ids={[asNodeId('x'), asNodeId('y')]} />
        <Reader onCtx={(s) => { last = s; }} />
      </SelectionContextProvider>,
    );
    expect(last).toEqual([asNodeId('x'), asNodeId('y')]);
  });

  it('publishes kinds when supplied', () => {
    function Publisher({ ids, kinds }: { ids: NodeId[]; kinds?: (string | undefined)[] }) {
      usePublishSelection(ids, kinds);
      return null;
    }
    function Reader({ onCtx }: { onCtx: (k: readonly (string | undefined)[] | undefined) => void }) {
      const ctx = useSelectionContext();
      onCtx(ctx?.kinds);
      return null;
    }
    let lastKinds: readonly (string | undefined)[] | undefined;
    render(
      <SelectionContextProvider>
        <Publisher ids={[asNodeId('a'), asNodeId('b')]} kinds={['rect', 'path']} />
        <Reader onCtx={(k) => { lastKinds = k; }} />
      </SelectionContextProvider>,
    );
    expect(lastKinds).toEqual(['rect', 'path']);
  });

  it('is a no-op outside any provider', () => {
    function Publisher() {
      usePublishSelection([asNodeId('z')]);
      return <div>ok</div>;
    }
    // Must not throw.
    expect(() => render(<Publisher />)).not.toThrow();
  });
});

describe('usePublishSelection effect stability', () => {
  it('does not republish stale ids when the provider state changes elsewhere', () => {
    function Publisher() {
      usePublishSelection([asNodeId('a')]);
      return null;
    }
    let ctx: ReturnType<typeof useSelectionContext> = null;
    function Reader() {
      ctx = useSelectionContext();
      return null;
    }
    render(
      <SelectionContextProvider>
        <Publisher />
        <Reader />
      </SelectionContextProvider>,
    );
    expect(ctx!.selection).toEqual(['a']);
    // Another owner publishes a different selection. The publisher's effect
    // must not refire and stomp it back to ['a'].
    act(() => ctx!.publishSelection([asNodeId('b')]));
    expect(ctx!.selection).toEqual(['b']);
  });
});

describe('usePublishSelection — unmount', () => {
  function Publisher({ ids }: { ids: readonly NodeId[] }): ReactNode {
    usePublishSelection(ids);
    return null;
  }
  function Reader({ onRead }: { onRead: (ids: readonly NodeId[]) => void }): ReactNode {
    onRead(useSelectionContext()!.selection);
    return null;
  }

  it('clears the selection a canvas published when that canvas goes away', () => {
    let seen: readonly NodeId[] = [];
    const tree = (mounted: boolean) => (
      <SelectionContextProvider>
        {mounted ? <Publisher ids={[asNodeId('a'), asNodeId('b')]} /> : null}
        <Reader onRead={(ids) => { seen = ids; }} />
      </SelectionContextProvider>
    );
    const { rerender } = render(tree(true));
    expect(seen).toEqual(['a', 'b']);
    rerender(tree(false));
    expect(seen).toEqual([]);
  });

  it('leaves the slot alone when another canvas has published since', () => {
    let seen: readonly NodeId[] = [];
    const tree = (first: boolean) => (
      <SelectionContextProvider>
        {first ? <Publisher ids={[asNodeId('a')]} /> : null}
        <Publisher ids={[asNodeId('z')]} />
        <Reader onRead={(ids) => { seen = ids; }} />
      </SelectionContextProvider>
    );
    const { rerender } = render(tree(true));
    expect(seen).toEqual(['z']);
    rerender(tree(false));
    expect(seen).toEqual(['z']);
  });

  it('keeps a selection another live canvas still holds when one holding the same goes away', () => {
    let seen: readonly NodeId[] = [];
    const tree = (second: boolean) => (
      <SelectionContextProvider>
        <Publisher ids={[asNodeId('n1')]} />
        {second ? <Publisher ids={[asNodeId('n1')]} /> : null}
        <Reader onRead={(ids) => { seen = ids; }} />
      </SelectionContextProvider>
    );
    const { rerender } = render(tree(true));
    rerender(tree(false));
    expect(seen).toEqual(['n1']);
  });

  it('keeps it when the first of two canvases holding it goes away', () => {
    let seen: readonly NodeId[] = [];
    const tree = (first: boolean) => (
      <SelectionContextProvider>
        {first ? <Publisher ids={[asNodeId('n1')]} /> : null}
        <Publisher ids={[asNodeId('n1')]} />
        <Reader onRead={(ids) => { seen = ids; }} />
      </SelectionContextProvider>
    );
    const { rerender } = render(tree(true));
    rerender(tree(false));
    expect(seen).toEqual(['n1']);
  });

  it('hands the slot back to a canvas still holding a selection when the latest publisher goes away', () => {
    let seen: readonly NodeId[] = [];
    const tree = (second: boolean) => (
      <SelectionContextProvider>
        <Publisher ids={[asNodeId('n1')]} />
        {second ? <Publisher ids={[asNodeId('n2')]} /> : null}
        <Reader onRead={(ids) => { seen = ids; }} />
      </SelectionContextProvider>
    );
    const { rerender } = render(tree(true));
    expect(seen).toEqual(['n2']);
    rerender(tree(false));
    expect(seen).toEqual(['n1']);
  });

  it('hands the slot to the latest live publisher, not an older one holding the same selection', () => {
    let seen: readonly NodeId[] = [];
    const tree = (third: boolean) => (
      <SelectionContextProvider>
        <Publisher ids={[asNodeId('x')]} />
        <Publisher ids={[asNodeId('y')]} />
        {third ? <Publisher ids={[asNodeId('x')]} /> : null}
        <Reader onRead={(ids) => { seen = ids; }} />
      </SelectionContextProvider>
    );
    const { rerender } = render(tree(false));
    expect(seen).toEqual(['y']);
    rerender(tree(true));
    expect(seen).toEqual(['x']);
    rerender(tree(false));
    expect(seen).toEqual(['y']);
  });

  it('keeps a selection another component republished by hand when the canvas that first published it goes away', () => {
    let seen: readonly NodeId[] = [];
    let republish: () => void = () => {};
    function Imperative(): ReactNode {
      const { publishSelection } = useSelectionContext()!;
      republish = () => publishSelection([asNodeId('x')]);
      return null;
    }
    const tree = (canvas: boolean) => (
      <SelectionContextProvider>
        {canvas ? <Publisher ids={[asNodeId('x')]} /> : null}
        <Imperative />
        <Reader onRead={(ids) => { seen = ids; }} />
      </SelectionContextProvider>
    );
    const { rerender } = render(tree(true));
    act(() => republish());
    rerender(tree(false));
    expect(seen).toEqual(['x']);
  });

  it('never falls back to a selection set by hand that a canvas has published over since', () => {
    let ctx: ReturnType<typeof useSelectionContext> = null;
    function Imperative(): ReactNode {
      ctx = useSelectionContext();
      return null;
    }
    const tree = (ids: readonly NodeId[], second: boolean) => (
      <SelectionContextProvider>
        <Publisher ids={[asNodeId('under')]} />
        {second ? <Publisher ids={ids} /> : null}
        <Imperative />
      </SelectionContextProvider>
    );
    const { rerender } = render(tree([asNodeId('a')], true));
    act(() => ctx!.publishSelection([asNodeId('by-hand')]));
    expect(ctx!.selection).toEqual(['by-hand']);
    rerender(tree([asNodeId('b')], true));
    expect(ctx!.selection).toEqual(['b']);
    rerender(tree([asNodeId('b')], false));
    expect(ctx!.selection).toEqual(['under']);
  });

  it('does not re-render one publisher when another publishes', () => {
    let renders = 0;
    function Counted(): ReactNode {
      usePublishSelection([asNodeId('a')]);
      renders++;
      return null;
    }
    let select: (ids: readonly NodeId[]) => void = () => {};
    function Other(): ReactNode {
      const [ids, setIds] = useState<readonly NodeId[]>([]);
      select = setIds;
      usePublishSelection(ids);
      return null;
    }
    render(<SelectionContextProvider><Counted /><Other /></SelectionContextProvider>);
    const before = renders;
    act(() => select([asNodeId('b')]));
    expect(renders).toBe(before);
  });

  it('keeps a selection published in the commit that removes the canvas that held the slot before', () => {
    let seen: readonly NodeId[] = [];
    let hideFirst: () => void = () => {};
    let selectLate: () => void = () => {};
    function Late(): ReactNode {
      const [ids, setIds] = useState<readonly NodeId[]>([]);
      useEffect(() => { if (ids.length) hideFirst(); }, [ids]);
      selectLate = () => setIds([asNodeId('y')]);
      usePublishSelection(ids);
      return null;
    }
    function Page(): ReactNode {
      const [first, setFirst] = useState(true);
      hideFirst = () => setFirst(false);
      return (
        <SelectionContextProvider>
          <Late />
          {first ? <Publisher ids={[asNodeId('x')]} /> : null}
          <Reader onRead={(ids) => { seen = ids; }} />
        </SelectionContextProvider>
      );
    }
    render(<Page />);
    expect(seen).toEqual(['x']);
    act(() => selectLate());
    expect(seen).toEqual(['y']);
  });
});

it('keeps a manual selection when a suspended publisher reveals without writing', async () => {
  const pending = new Promise<never>(() => {});
  let selection: ReturnType<typeof useSelectionContext>;
  function Read() { selection = useSelectionContext(); return null; }
  function Publish({ id, hide }: { id: string; hide: boolean }) {
    usePublishSelection([asNodeId(id)]);
    if (hide) throw pending;
    return null;
  }
  const app = (id: string, hide = false) => (
    <SelectionContextProvider>
      <Read />
      <Suspense fallback={<span>Hidden</span>}><Publish id={id} hide={hide} /></Suspense>
    </SelectionContextProvider>
  );
  const { rerender, getByText } = render(app('a'));
  expect(selection!.selection).toEqual(['a']);
  rerender(app('a', true));
  expect(getByText('Hidden')).toBeTruthy();
  act(() => selection!.publishSelection([asNodeId('manual')]));
  await act(async () => rerender(app('a')));
  expect(selection!.selection).toEqual(['manual']);
  rerender(app('a', true));
  await act(async () => rerender(app('b')));
  expect(selection!.selection).toEqual(['b']);
});
