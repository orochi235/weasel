import { describe, expect, it, vi } from 'vitest';
import { useState, type ReactElement } from 'react';
import { fireEvent, render } from '@testing-library/react';
import { Button } from '../Button';
import { CurveEditor, type ControlPoint } from './CurveEditor';
import { CustomLayer } from './CustomLayer';
import { FunctionLayer } from './FunctionLayer';
import { LayeredCurveEditor } from './LayeredCurveEditor';
import { functionLayerState, type AnchorRenderCtx } from './createFunctionLayer';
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
