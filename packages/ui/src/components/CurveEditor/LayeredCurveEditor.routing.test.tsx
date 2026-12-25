import { describe, expect, it, vi } from 'vitest';
import { useState, type ReactElement } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { Button } from '../Button';
import { CurveEditor, type ControlPoint } from './CurveEditor';
import { CustomLayer } from './CustomLayer';
import { FunctionLayer } from './FunctionLayer';
import { KeyframeLayer } from './KeyframeLayer';
import { keyframeLayerState } from './createKeyframeLayer';
import { LayeredCurveEditor } from './LayeredCurveEditor';
import { createFunctionLayer, functionLayerState, type AnchorRenderCtx, type FunctionLayerState } from './createFunctionLayer';
import type { CurveLayer } from './layerTypes';

// jsdom lays nothing out, so a client point is a plot point. The plot is 200×100 over [0, 1]²: model (x, y) is plot
// (200x, 100 - 100y).
const svg = (): SVGSVGElement => document.querySelector('svg')!;
const anchors = (): Element[] => [...document.querySelectorAll('[data-anchor-index]')];
const press = (x: number, y: number): void => {
  fireEvent.pointerDown(svg(), { clientX: x, clientY: y, button: 0, pointerId: 1 });
  fireEvent.pointerUp(document, { clientX: x, clientY: y, pointerId: 1 });
};
const ENDS = functionLayerState([{ x: 0, y: 0 }, { x: 1, y: 1 }]);

describe('a press in empty space', () => {
  it('outside the drawn plot adds no point', () => {
    const onInput = vi.fn();
    const onChange = vi.fn();
    render(
      <LayeredCurveEditor width={200} height={100}>
        <FunctionLayer addPointMode="click-empty" state={ENDS} onInput={onInput} onChange={onChange} />
      </LayeredCurveEditor>,
    );
    press(100, -20);
    press(220, 50);
    expect(onInput).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    press(100, 20);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('that inserts a point stops there, as a press on a mark does', () => {
    const parent = vi.fn();
    const onChange = vi.fn();
    render(
      <div onPointerDown={parent}>
        <LayeredCurveEditor width={200} height={100}>
          <FunctionLayer addPointMode="click-empty" state={ENDS} onChange={onChange} />
        </LayeredCurveEditor>
      </div>,
    );
    press(100, 20);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(parent).not.toHaveBeenCalled();
  });
});

const THREE: ControlPoint[] = [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }];

/** A text field drawn into the plot by a layer of its own. */
const textField: CurveLayer<null> = {
  id: 'text',
  render: () => <foreignObject width={100} height={20}><input data-text="" /></foreignObject>,
};

function Controlled(props: { children?: ReactElement; renderAnchor?: (a: AnchorRenderCtx) => ReactElement }): ReactElement {
  const [value, setValue] = useState<ControlPoint[]>(THREE);
  return <CurveEditor value={value} onInput={setValue} renderAnchor={props.renderAnchor} width={200} height={100}>{props.children}</CurveEditor>;
}

const cy = (): string | null => anchors()[1].getAttribute('cy') ?? anchors()[1].querySelector('[cy]')?.getAttribute('cy') ?? null;

describe('a key the plot hears', () => {
  it('leaves undo in a text field to the field', () => {
    render(<Controlled><CustomLayer layer={textField} state={null} /></Controlled>);
    fireEvent.keyDown(anchors()[1], { key: 'ArrowUp', shiftKey: true });
    const nudged = cy();
    expect(nudged).not.toBe('50');
    const input = document.querySelector('[data-text]')!;
    expect(fireEvent.keyDown(input, { key: 'z', ctrlKey: true })).toBe(true);
    expect(cy()).toBe(nudged);
  });

  it('does nothing with a key a mark inside it already handled', () => {
    const own = vi.fn((e: { preventDefault(): void }) => e.preventDefault());
    render(<Controlled renderAnchor={(a) => <circle data-own="" cx={a.cx} cy={a.cy} r={4} onKeyDown={own} />} />);
    const mark = (): Element => anchors()[1].querySelector('[data-own]')!;
    fireEvent.keyDown(anchors()[1], { key: 'ArrowUp', shiftKey: true });
    const nudged = cy();
    expect(nudged).not.toBe('50');
    fireEvent.keyDown(mark(), { key: 'ArrowUp' });
    expect(own).toHaveBeenCalledTimes(1);
    expect(cy()).toBe(nudged);
    fireEvent.keyDown(mark(), { key: 'z', ctrlKey: true });
    expect(cy()).toBe(nudged);
  });
});

describe('a context menu from the keyboard', () => {
  it('acts on the focused anchor, not on where the browser put the pointer', () => {
    const FOUR: ControlPoint[] = [{ x: 0, y: 0 }, { x: 0.25, y: 0.5 }, { x: 0.75, y: 0.5 }, { x: 1, y: 1 }];
    function Four(): ReactElement {
      const [value, setValue] = useState<ControlPoint[]>(FOUR);
      return <CurveEditor value={value} onInput={setValue} endpoints="pinned-x" width={200} height={100} />;
    }
    render(<Four />);
    const target = anchors()[2];
    // Anchor 2 sits at plot (150, 50); the browser puts a keyboard menu's point at the target's corner or at zero.
    target.getBoundingClientRect = () => ({ left: 146, top: 46, width: 8, height: 8, right: 154, bottom: 54, x: 146, y: 46, toJSON: () => ({}) });
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 0, clientY: 0 });
    Object.defineProperty(menu, 'pointerType', { value: '' });
    fireEvent(target, menu);
    expect(menu.defaultPrevented).toBe(true);
    expect(anchors()).toHaveLength(3);
    expect(anchors()[1].getAttribute('cx')).toBe('50');
  });
});

describe('a held editor', () => {
  it('holds the kit controls a layer draws into it', () => {
    const controls: CurveLayer<null> = {
      id: 'controls',
      render: () => <foreignObject width={100} height={30}><Button>Reset</Button></foreignObject>,
    };
    render(
      <LayeredCurveEditor width={200} height={100} disabled disabledReason="Rendering">
        <CustomLayer layer={controls} state={null} />
      </LayeredCurveEditor>,
    );
    expect(document.querySelector('button')!.getAttribute('aria-disabled')).toBe('true');
  });
});

it('leaves empty plot history shortcuts available to the host', () => {
  render(<Controlled />);
  expect(fireEvent.keyDown(anchors()[1], { key: 'z', ctrlKey: true })).toBe(true);
});

it('leaves a child-handled context menu to the child', () => {
  render(<Controlled renderAnchor={(a) => (
    <circle cx={a.cx} cy={a.cy} r={4} onContextMenu={(e) => e.preventDefault()} />
  )} />);
  fireEvent.contextMenu(anchors()[1].querySelector('circle')!, { clientX: 100, clientY: 50 });
  expect(anchors()).toHaveLength(3);
});

it('uses the focused layer for a keyboard menu on overlapping anchors', () => {
  const lower = vi.fn();
  const upper = vi.fn();
  const state = functionLayerState(THREE);
  render(
    <LayeredCurveEditor width={200} height={100}>
      <FunctionLayer id="lower" state={state} onChange={lower} />
      <FunctionLayer id="upper" state={state} onChange={upper} />
    </LayeredCurveEditor>,
  );
  const target = anchors()[1];
  target.getBoundingClientRect = () => new DOMRect(96, 46, 8, 8);
  const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
  Object.defineProperty(menu, 'pointerType', { value: '' });
  fireEvent(target, menu);
  expect(lower).toHaveBeenCalledTimes(1);
  expect(upper).not.toHaveBeenCalled();
});

it.each([' ', 'Enter'])('consumes %j during a drag except in an editable field', (key) => {
  render(<Controlled><CustomLayer layer={textField} state={null} /></Controlled>);
  fireEvent.pointerDown(svg(), { clientX: 100, clientY: 50, button: 0, pointerId: 1 });
  expect(fireEvent.keyDown(anchors()[1], { key })).toBe(false);
  expect(fireEvent.keyDown(document.querySelector('[data-text]')!, { key })).toBe(true);
});

it.each(['function', 'keyframe'])('uses the current %s clamp during a drag', (kind) => {
  const onChange = vi.fn();
  const points = functionLayerState(THREE);
  const keys = keyframeLayerState([{ t: 0.5, value: 0.5 }]);
  const plot = (xClamp: readonly [number, number]) => (
    <LayeredCurveEditor width={200} height={100}>
      {kind === 'function'
        ? <FunctionLayer state={points} xClamp={xClamp} onChange={onChange} />
        : <KeyframeLayer state={keys} xClamp={xClamp} onChange={onChange} />}
    </LayeredCurveEditor>
  );
  const { rerender } = render(plot([0, 1]));
  fireEvent.pointerDown(svg(), { clientX: 100, clientY: 50, button: 0, pointerId: 1 });
  rerender(plot([0, 0.6]));
  fireEvent.pointerMove(document, { clientX: 160, clientY: 30, pointerId: 1, buttons: 1 });
  fireEvent.pointerUp(document, { clientX: 160, clientY: 30, pointerId: 1 });
  expect(onChange).toHaveBeenCalledTimes(1);
  const next = onChange.mock.calls[0][0];
  expect(kind === 'function' ? next.points[1].x : next.keys[0].t).toBeCloseTo(0.6);
});

it('cancels a read-only drag when the plot becomes disabled', () => {
  const onChange = vi.fn();
  const onCancel = vi.fn();
  const state = functionLayerState(THREE);
  const plot = (disabled: boolean) => (
    <LayeredCurveEditor width={200} height={100} readOnly readOnlyPresses disabled={disabled}>
      <FunctionLayer state={state} onChange={onChange} onCancel={onCancel} onInput={() => {}} />
    </LayeredCurveEditor>
  );
  const { rerender } = render(plot(false));
  fireEvent.pointerDown(svg(), { clientX: 100, clientY: 50, button: 0, pointerId: 1 });
  fireEvent.pointerMove(document, { clientX: 120, clientY: 30, pointerId: 1, buttons: 1 });
  rerender(plot(true));
  fireEvent.pointerUp(document, { clientX: 120, clientY: 30, pointerId: 1 });
  expect(onCancel).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

it('routes keyboard menus on anchors in an iframe portal', () => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  try {
    const body = frame.contentDocument!.body;
    const { unmount } = render(createPortal(<Controlled />, body));
    try {
      const marks = () => body.querySelectorAll('[data-anchor-index]');
      const target = marks()[1];
      expect(target instanceof Element).toBe(false);
      target.getBoundingClientRect = () => new DOMRect(96, 46, 8, 8);
      const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      Object.defineProperty(menu, 'pointerType', { value: '' });
      fireEvent(target, menu);
      expect(marks()).toHaveLength(2);
    } finally {
      unmount();
    }
  } finally {
    frame.remove();
  }
});

describe('a pointer menu on a lower layer\'s anchor', () => {
  const lowerState = functionLayerState(THREE);

  it('reaches it through an upper curve that claims the point only to insert there', () => {
    const lower = vi.fn();
    const upper = vi.fn();
    render(
      <LayeredCurveEditor width={200} height={100}>
        <FunctionLayer id="lower" state={lowerState} onChange={lower} />
        <FunctionLayer id="upper" state={functionLayerState([{ x: 0, y: 1 }, { x: 1, y: 0 }])} onChange={upper} />
      </LayeredCurveEditor>,
    );
    fireEvent.contextMenu(svg(), { clientX: 100, clientY: 50 });
    expect(upper).not.toHaveBeenCalled();
    expect(lower).toHaveBeenCalledTimes(1);
    expect(lower.mock.calls[0][0].points).toEqual([{ x: 0, y: 0 }, { x: 1, y: 1 }]);
  });

  it('stops at an upper locked anchor over it, which it does not delete', () => {
    const lower = vi.fn();
    const upper = vi.fn();
    const locked = functionLayerState([{ x: 0, y: 1 }, { x: 0.5, y: 0.5, locked: true }, { x: 1, y: 0 }]);
    render(
      <LayeredCurveEditor width={200} height={100}>
        <FunctionLayer id="lower" state={lowerState} onChange={lower} />
        <FunctionLayer id="upper" state={locked} onChange={upper} />
      </LayeredCurveEditor>,
    );
    fireEvent.contextMenu(svg(), { clientX: 100, clientY: 50 });
    expect(upper).not.toHaveBeenCalled();
    expect(lower).not.toHaveBeenCalled();
  });
});

describe('a keyboard menu on one of two anchors at one point', () => {
  it.each([1, 2])('offers the layer the focused anchor %i, not the one a hit test there finds first', (focused) => {
    const seen: unknown[] = [];
    const base = createFunctionLayer();
    const layer: CurveLayer<FunctionLayerState> = {
      ...base,
      onContextMenu: (state, hit, e, ctx, extra) => {
        seen.push(hit);
        return base.onContextMenu!(state, hit, e, ctx, extra);
      },
    };
    const state = functionLayerState([{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]);
    render(
      <LayeredCurveEditor width={200} height={100}>
        <CustomLayer layer={layer} state={state} onInput={() => {}} />
      </LayeredCurveEditor>,
    );
    const target = anchors()[focused];
    target.getBoundingClientRect = () => new DOMRect(96, 46, 8, 8);
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    Object.defineProperty(menu, 'pointerType', { value: '' });
    fireEvent(target, menu);
    expect(seen).toEqual([{ kind: 'anchor', payload: { index: focused } }]);
  });

  it('hit-tests the focused mark\'s middle for a layer with no hitOf', () => {
    const seen: unknown[] = [];
    const layer: CurveLayer<null> = {
      id: 'marks',
      render: () => <><rect data-mark="0" tabIndex={0} /><rect data-mark="1" tabIndex={0} /></>,
      hitTest: () => ({ kind: 'mark', payload: 0 }),
      onContextMenu: (_s, hit) => { seen.push(hit); },
    };
    render(
      <LayeredCurveEditor width={200} height={100}>
        <CustomLayer layer={layer} state={null} />
      </LayeredCurveEditor>,
    );
    const target = document.querySelector('[data-mark="1"]')!;
    target.getBoundingClientRect = () => new DOMRect(96, 46, 8, 8);
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    Object.defineProperty(menu, 'pointerType', { value: '' });
    fireEvent(target, menu);
    expect(seen).toEqual([{ kind: 'mark', payload: 0 }]);
  });
});
