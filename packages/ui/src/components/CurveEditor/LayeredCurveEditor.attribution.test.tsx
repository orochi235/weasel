import { describe, expect, it } from 'vitest';
import { useState, type ReactElement } from 'react';
import { flushSync } from 'react-dom';
import { act, fireEvent, render } from '@testing-library/react';
import { CustomLayer } from './CustomLayer';
import { LayeredCurveEditor } from './LayeredCurveEditor';
import type { CurveLayer } from './layerTypes';

// Which layers an undo step holds: the edited one, and those its consumer changed in the commits answering that edit.

/** A layer counting up on Enter, and holding the pointer's x while dragged. */
const counter = (id: string, dragged = false): CurveLayer<number> => ({
  id,
  render: (n) => <text data-count={id}>{n}</text>,
  onKeyDown: (n, e, _ctx, { commit }) => { if (e.key === 'Enter') commit(n + 1); },
  ...(dragged && {
    hitTest: () => ({ kind: 'all' }),
    onPointerDown: () => ({ onMove: (_n: number, model: { x: number }) => Math.round(model.x * 200) }),
  }),
});
const still = (id: string): CurveLayer<number> => ({ id, render: (n) => <text data-count={id}>{n}</text> });

const svg = (): SVGSVGElement => document.querySelector('svg')!;
const counts = (...ids: string[]): (string | null)[] => ids.map((id) => document.querySelector(`[data-count="${id}"]`)!.textContent);
const undo = () => fireEvent.keyDown(svg(), { key: 'z', ctrlKey: true });
const redo = () => fireEvent.keyDown(svg(), { key: 'z', ctrlKey: true, shiftKey: true });
const drag = (...xs: number[]) => {
  for (const x of xs) fireEvent.pointerMove(document, { clientX: x, clientY: 50, pointerId: 1 });
};
const down = () => fireEvent.pointerDown(svg(), { clientX: 10, clientY: 50, button: 0, pointerId: 1 });
const up = (x: number) => fireEvent.pointerUp(document, { clientX: x, clientY: 50, pointerId: 1 });

describe('a key two layers edit', () => {
  const top = counter('top');
  const bottom = counter('bottom');
  const third = still('third');

  it('leaves out of a later undo what an earlier layer proposed and its consumer declined', () => {
    const offered: number[] = [];
    function Host(): ReactElement {
      const [b, setB] = useState(0);
      return (
        <LayeredCurveEditor width={200} height={100}>
          <CustomLayer layer={bottom} state={b} onInput={setB} />
          <CustomLayer layer={top} state={0} onInput={(n) => { offered.push(n); }} />
        </LayeredCurveEditor>
      );
    }
    render(<Host />);
    fireEvent.keyDown(svg(), { key: 'Enter' });
    expect(counts('top', 'bottom')).toEqual(['0', '1']);
    offered.length = 0;
    undo();
    expect(counts('top', 'bottom')).toEqual(['0', '0']);
    redo();
    expect(counts('top', 'bottom')).toEqual(['0', '1']);
    expect(offered).toEqual([]);
  });

  it('keeps a layer one of them changed in that one\'s step alone', () => {
    function Host(): ReactElement {
      const [a, setA] = useState(0);
      const [b, setB] = useState(0);
      const [c, setC] = useState(0);
      return (
        <LayeredCurveEditor width={200} height={100}>
          <CustomLayer layer={third} state={c} onInput={setC} />
          <CustomLayer layer={bottom} state={b} onInput={setB} />
          <CustomLayer layer={top} state={a} onInput={(n) => { setA(n); setC(n * 10); }} />
        </LayeredCurveEditor>
      );
    }
    render(<Host />);
    fireEvent.keyDown(svg(), { key: 'Enter' });
    expect(counts('top', 'bottom', 'third')).toEqual(['1', '1', '10']);
    undo();
    expect(counts('top', 'bottom', 'third')).toEqual(['1', '0', '10']);
    undo();
    expect(counts('top', 'bottom', 'third')).toEqual(['0', '0', '0']);
    redo();
    expect(counts('top', 'bottom', 'third')).toEqual(['1', '0', '10']);
    redo();
    expect(counts('top', 'bottom', 'third')).toEqual(['1', '1', '10']);
  });

  it('asks no layer that left on an earlier one\'s edit', () => {
    const seen: number[] = [];
    function Host(): ReactElement {
      const [a, setA] = useState(0);
      return (
        <LayeredCurveEditor width={200} height={100}>
          {a === 0 && <CustomLayer layer={bottom} state={0} onInput={(n) => { seen.push(n); }} />}
          <CustomLayer layer={top} state={a} onInput={setA} />
        </LayeredCurveEditor>
      );
    }
    render(<Host />);
    fireEvent.keyDown(svg(), { key: 'Enter' });
    expect(counts('top')).toEqual(['1']);
    expect(seen).toEqual([]);
  });
});

describe('a drag while other layers change', () => {
  const dragged = counter('dragged', true);
  const companion = still('companion');
  const other = still('other');
  let setOther: (n: number) => void = () => {};

  function Host({ then }: { then?: () => void }): ReactElement {
    const [d, setD] = useState(0);
    const [c, setC] = useState(0);
    const [o, setO] = useState(0);
    setOther = setO;
    return (
      <LayeredCurveEditor width={200} height={100}>
        <CustomLayer layer={other} state={o} onInput={setO} />
        <CustomLayer layer={dragged} state={d} onInput={(n) => { flushSync(() => { setD(n); setC(n + 1); }); then?.(); }} />
        {/* Restored after the dragged layer, whose consumer sets it again. */}
        <CustomLayer layer={companion} state={c} onInput={setC} />
      </LayeredCurveEditor>
    );
  }
  const now = () => counts('dragged', 'companion', 'other');

  it('undoes the layers its consumer changed with it, and leaves an independent change alone', () => {
    render(<Host />);
    down();
    drag(20, 30);
    act(() => setOther(5));
    drag(40);
    up(40);
    expect(now()).toEqual(['40', '41', '5']);
    undo();
    expect(now()).toEqual(['0', '0', '5']);
    redo();
    expect(now()).toEqual(['40', '41', '5']);
  });

  it('tells apart two commits in one task', () => {
    render(<Host then={() => flushSync(() => setOther(7))} />);
    down();
    drag(20);
    up(20);
    expect(now()).toEqual(['20', '21', '7']);
    undo();
    expect(now().at(-1)).toBe('7');
  });
});
