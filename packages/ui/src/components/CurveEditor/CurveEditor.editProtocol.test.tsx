import { expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { describeEditProtocol } from '../../testing/describeEditProtocol.fixtures';
import { CurveEditor, type ControlPoint } from './CurveEditor';
import { functionLayerState } from './createFunctionLayer';
import { FunctionLayer } from './FunctionLayer';
import { CustomLayer } from './CustomLayer';
import { LayeredCurveEditor } from './LayeredCurveEditor';
import type { CurveLayer } from './layerTypes';

// jsdom lays nothing out, so a client point is a plot point. The plot is 200×100 over the unit square.
const POINTS: readonly ControlPoint[] = [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }];
const anchor = (i: number): Element => document.querySelectorAll('[data-anchor-index]')[i]!;
const placeOf = (el: Element) => [el.getAttribute('cx'), el.getAttribute('cy')];

describeEditProtocol<readonly ControlPoint[]>('CurveEditor', {
  value: POINTS,
  render: (value, cb, hold) => <CurveEditor value={value} {...cb} {...hold} width={200} height={100} />,
  drawn: () => placeOf(anchor(1)),
  drag: {
    target: () => anchor(1),
    from: { clientX: 100, clientY: 50 }, to: { clientX: 120, clientY: 30 }, past: { clientX: 140, clientY: 20 },
    second: () => anchor(0),
  },
  key: { target: () => anchor(1), key: 'ArrowUp' },
  without: (points) => [points[0]!, points[2]!],
  elsewhere: (points) => [points[0]!, points[1]!, { x: 1, y: 0.25 }],
});

/** A layer of one number, drawn and dragged along x. */
const dial: CurveLayer<number> = {
  id: 'dial',
  render: (x, ctx) => <rect data-dial="" tabIndex={0} x={ctx.toPlot({ x, y: 0 }).x} />,
  hitTest: () => ({ kind: 'dial' }),
  onPointerDown: () => ({ onMove: (_, model) => model.x }),
  onKeyDown: (x, e, _, { commit }) => {
    if (e.key !== 'ArrowRight') return;
    e.preventDefault();
    commit(x + 0.1);
  },
};
const dialEl = (): Element => document.querySelector('[data-dial]')!;

describeEditProtocol<number>('a custom curve layer', {
  value: 0.5,
  render: (value, cb, hold) => (
    <LayeredCurveEditor width={200} height={100} {...hold}><CustomLayer layer={dial} state={value} {...cb} /></LayeredCurveEditor>
  ),
  drawn: () => dialEl().getAttribute('x'),
  drag: {
    target: dialEl,
    from: { clientX: 100, clientY: 50 }, to: { clientX: 120, clientY: 50 }, past: { clientX: 140, clientY: 50 },
  },
  key: { target: dialEl, key: 'ArrowRight' },
});

it.each<[string, (m: { leave(): void }) => void]>([
  ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
  ['its layer leaving', (m) => m.leave()],
])('a layer canceled by %s is put back to the state its gesture answers', (_, end) => {
  const onInput = vi.fn();
  const onCancel = vi.fn();
  const layer: CurveLayer<number> = { ...dial, onPointerDown: () => ({ onMove: (_s, model) => model.x, onCancel: () => 0.75 }) };
  const editor = (there: boolean) => (
    <LayeredCurveEditor width={200} height={100}>
      {there && <CustomLayer layer={layer} state={0.5} onInput={onInput} onCancel={onCancel} />}
    </LayeredCurveEditor>
  );
  const { rerender } = render(editor(true));
  fireEvent.pointerDown(dialEl(), { clientX: 100, clientY: 50, pointerId: 1 });
  fireEvent.pointerMove(document, { clientX: 120, clientY: 50, pointerId: 1 });
  end({ leave: () => rerender(editor(false)) });
  expect(onInput.mock.calls).toEqual([[0.6], [0.75]]);
  expect(onCancel).toHaveBeenCalledTimes(1);
});

it('takes back only the point a press on the curve added, keeping one the consumer added during the drag', () => {
  let add!: () => void;
  let points!: readonly ControlPoint[];
  function Owner() {
    const [value, setValue] = useState<readonly ControlPoint[]>([{ x: 0, y: 0 }, { x: 1, y: 1 }]);
    points = value;
    add = () => setValue((now) => [...now, { x: 1, y: 0 }]);
    return (
      <>
        <button type="button" onClick={add}>add</button>
        <CurveEditor value={value} onInput={setValue} width={200} height={100} />
      </>
    );
  }
  const { getByText } = render(<Owner />);
  fireEvent.pointerDown(document.querySelector('svg')!, { clientX: 100, clientY: 50, pointerId: 1 });
  expect(points).toHaveLength(3);
  fireEvent.click(getByText('add'));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(points).toEqual([{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 1, y: 0 }]);
});

it('draws the value again once the consumer removes the anchor being dragged', () => {
  const editor = (value: readonly ControlPoint[]) => <CurveEditor value={value} onInput={() => {}} width={200} height={100} />;
  const { rerender } = render(editor(POINTS));
  fireEvent.pointerDown(anchor(1), { clientX: 100, clientY: 50, pointerId: 1 });
  fireEvent.pointerMove(document, { clientX: 120, clientY: 30, pointerId: 1 });
  rerender(editor([POINTS[0]!, POINTS[2]!]));
  fireEvent.pointerMove(document, { clientX: 140, clientY: 30, pointerId: 1 });
  expect(document.querySelectorAll('[data-anchor-index]')).toHaveLength(2);
});

it.each([false, true])('cancels when a function layer becomes noninteractive (owner preview: %s)', (preview) => {
  const onCancel = vi.fn();
  const onChange = vi.fn();
  function Editor({ interactive }: { interactive: boolean }) {
    const [state, setState] = useState(() => functionLayerState(POINTS));
    return (
      <LayeredCurveEditor width={200} height={100} xRange={[0, 1]} yRange={[0, 1]} history={false}>
        <FunctionLayer state={state} interactive={interactive} onInput={preview ? setState : undefined}
          onCancel={onCancel} onChange={onChange} />
      </LayeredCurveEditor>
    );
  }
  const view = render(<Editor interactive />);
  fireEvent.pointerDown(anchor(1), { clientX: 100, clientY: 50, pointerId: 1 });
  fireEvent.pointerMove(document, { clientX: 120, clientY: 30, pointerId: 1 });
  view.rerender(<Editor interactive={false} />);
  fireEvent.pointerUp(document, { clientX: 120, clientY: 30, pointerId: 1 });
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
  view.rerender(<Editor interactive />);
  expect(placeOf(anchor(1))).toEqual(['100', '50']);
});
