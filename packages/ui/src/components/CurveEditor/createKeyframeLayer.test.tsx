import { describe, expect, it, vi } from 'vitest';
import { useState, type ReactElement } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import * as geom from '@weasel-js/geom';
import {
  applyKeyframeDrag,
  keyframeLayerState,
  type KeyframeLayerOptions,
  type KeyframeLayerState,
} from './createKeyframeLayer';
import { LayeredCurveEditor } from './LayeredCurveEditor';
import { withHandleAt } from './keyframeEdits';
import { KeyframeLayer } from './KeyframeLayer';
import { handleSize } from '../../handles';

// Plot is 200×100 over t 0..1000, value 0..10; jsdom's svg rect sits at the
// origin, so client coords are plot coords: x = t / 5, y = 100 - value * 10.
const KEYS = [
  { t: 0, value: 0 },
  { t: 500, value: 10, easing: { bezier: [0.4, 0, 0.2, 1] as const } },
  { t: 1000, value: 5 },
];

interface HarnessProps {
  config?: KeyframeLayerOptions;
  initial?: Partial<KeyframeLayerState>;
  onChange?: (next: KeyframeLayerState) => void;
  onCommit?: (next: KeyframeLayerState, prev: KeyframeLayerState) => void;
  xRange?: readonly [number, number];
  yRange?: readonly [number, number];
}

function Harness({ config, initial, onChange, onCommit, xRange = [0, 1000], yRange = [0, 10] }: HarnessProps): ReactElement {
  const [state, setState] = useState<KeyframeLayerState>(() => ({ ...keyframeLayerState(KEYS), ...initial }));
  return (
    <LayeredCurveEditor width={200} height={100} xRange={xRange} yRange={yRange} history={false}>
      <KeyframeLayer
        label="x"
        {...config}
        state={state}
        onInput={(next) => { setState(next); onChange?.(next); }}
        onChange={onCommit}
      />
    </LayeredCurveEditor>
  );
}

const svg = (): SVGSVGElement => document.querySelector('svg')!;
const down = (x: number, y: number, extra: object = {}) =>
  fireEvent.pointerDown(svg(), { clientX: x, clientY: y, button: 0, pointerId: 1, ...extra });
const move = (x: number, y: number, extra: object = {}) =>
  fireEvent.pointerMove(document, { clientX: x, clientY: y, pointerId: 1, ...extra });
const up = (x: number, y: number) =>
  fireEvent.pointerUp(document, { clientX: x, clientY: y, pointerId: 1 });

describe('createKeyframeLayer — rendering', () => {
  it('renders one focusable, named marker per key', () => {
    render(<Harness config={{ formatX: (t) => `${Math.round(t)} ms` }} />);
    const keys = document.querySelectorAll('[data-keyframe-index]');
    expect(keys).toHaveLength(3);
    for (const k of keys) expect(k.getAttribute('tabindex')).toBe('0');
    expect(screen.getByRole('button', { name: 'x key at 500 ms' })).toBeInTheDocument();
  });

  it('draws the eased curve from the first key to the last', () => {
    render(<Harness />);
    const d = document.querySelector('[data-curve-element="curve"]')!.getAttribute('d')!;
    expect(d.startsWith('M0,100')).toBe(true);
    expect(d.endsWith('L200,50')).toBe(true);
  });

  // The diamond's size is an SVG geometry attribute, readable here; the token
  // behind it is not, because jsdom resolves no var(). Asserting the attribute
  // against `handleSize` stands in for the visual claim that a keyframe key and
  // a timeline key are one size.
  it('draws each key at the default handle rank, centred on its point', () => {
    render(<Harness />);
    const edge = handleSize('--wzl-handle-size');
    for (const k of document.querySelectorAll('rect[data-keyframe-index]')) {
      expect(Number(k.getAttribute('width'))).toBe(edge);
      expect(Number(k.getAttribute('height'))).toBe(edge);
      const [, cx, cy] = /rotate\(45 ([\d.]+) ([\d.]+)\)/.exec(k.getAttribute('transform')!)!;
      expect(Number(k.getAttribute('x'))).toBeCloseTo(Number(cx) - edge / 2);
      expect(Number(k.getAttribute('y'))).toBeCloseTo(Number(cy) - edge / 2);
    }
  });

  it('gives the drag ghost the same geometry as the key it stands for', () => {
    render(<Harness />);
    down(100, 0);
    move(120, 10);
    const ghost = document.querySelector('[data-keyframe-ghost]')!;
    expect(Number(ghost.getAttribute('width'))).toBe(handleSize('--wzl-handle-size'));
  });

  it('labels the plot as a group, not an image, so its keys stay reachable', () => {
    render(<Harness />);
    expect(svg().getAttribute('role')).toBe('group');
  });
});

describe('createKeyframeLayer — key drag', () => {
  it('ghosts the target while the committed key holds, then commits re-sorted', () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    down(100, 0);
    move(210, 20);
    const dragged = document.querySelector('[data-keyframe-index="1"]')!;
    expect(dragged.getAttribute('data-dragging')).toBe('true');
    expect(document.querySelector('[data-keyframe-ghost]')).not.toBeNull();
    expect(onCommit).not.toHaveBeenCalled();
    up(210, 20);
    expect(onCommit).toHaveBeenCalledTimes(1);
    const next = onCommit.mock.calls[0][0] as KeyframeLayerState;
    expect(next.keys.map((k) => k.t)).toEqual([0, 1000, 1050]);
    expect(next.keys[2].value).toBeCloseTo(8);
    expect(next.keys[2].easing).toEqual(KEYS[1].easing);
    expect(next.selectedKey).toBe(2);
    expect(next.drag).toBeNull();
    expect(document.querySelector('[data-keyframe-ghost]')).toBeNull();
  });

  it('keeps the selected segment on the key it runs into when a drag re-sorts the keys', () => {
    const onCommit = vi.fn();
    render(<Harness initial={{ selectedSegment: 2 }} onCommit={onCommit} />);
    down(100, 0);
    move(210, 20);
    const band = document.querySelector('rect:not([data-keyframe-index]):not([data-keyframe-ghost])')!;
    expect(Number(band.getAttribute('x'))).toBe(0);
    expect(Number(band.getAttribute('width'))).toBe(200);
    up(210, 20);
    const next = onCommit.mock.calls[0][0] as KeyframeLayerState;
    expect(next.keys.map((k) => k.t)).toEqual([0, 1000, 1050]);
    expect(next.selectedSegment).toBe(1);
  });

  it('moves the selected segment with a key nudged past its neighbor', () => {
    const onCommit = vi.fn();
    render(<Harness config={{ step: { x: 600 } }} initial={{ selectedSegment: 1 }} onCommit={onCommit} />);
    fireEvent.keyDown(document.querySelector('[data-keyframe-index="1"]')!, { key: 'ArrowRight' });
    const next = onCommit.mock.calls[0][0] as KeyframeLayerState;
    expect(next.keys.map((k) => k.t)).toEqual([0, 1000, 1100]);
    expect(next.selectedSegment).toBe(2);
  });

  it('drops the selected segment when its key becomes the first', () => {
    const onCommit = vi.fn();
    render(<Harness initial={{ selectedSegment: 1 }} onCommit={onCommit} />);
    down(0, 100);
    move(150, 50);
    up(150, 50);
    expect((onCommit.mock.calls[0][0] as KeyframeLayerState).selectedSegment).toBeNull();
  });

  it('commits the keys untouched when a key is pressed and released in place', () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    down(100, 0);
    up(100, 0);
    const next = onCommit.mock.calls[0][0] as KeyframeLayerState;
    expect(next.keys).toBe(KEYS);
    expect(next.selectedKey).toBe(1);
  });

  it('commits nothing for a key dragged away and back to the pixel it was pressed on', () => {
    const onCommit = vi.fn();
    const onChange = vi.fn();
    // Value 0 sits off the pixel grid at y ≈ 68.27, so the press reads a value the key never had.
    render(<Harness initial={{ selectedKey: 0 }} yRange={[-3.3, 7.1]} onCommit={onCommit} onChange={onChange} />);
    down(1, 68);
    move(40, 20);
    move(1, 68);
    up(1, 68);
    expect(onCommit).not.toHaveBeenCalled();
    expect((onChange.mock.calls.at(-1)![0] as KeyframeLayerState).keys).toBe(KEYS);
  });

  describe('an axis the pointer has not traveled on', () => {
    // The middle key, at t 480, sits at plot (96, 50), 4 px from the snap time 500.
    const keys = [{ t: 0, value: 0 }, { t: 480, value: 5 }, { t: 1000, value: 5 }];

    it('leaves a key dragged away and back unsnapped', () => {
      const onCommit = vi.fn();
      const onChange = vi.fn();
      render(<Harness initial={{ keys, selectedKey: 1 }} config={{ snapX: [500] }} onCommit={onCommit} onChange={onChange} />);
      down(96, 50);
      move(150, 20);
      move(96, 50);
      up(96, 50);
      expect(onCommit).not.toHaveBeenCalled();
      expect((onChange.mock.lastCall![0] as KeyframeLayerState).keys).toBe(keys);
    });

    it('keeps the time of a key dragged straight up, snap or not', () => {
      const onCommit = vi.fn();
      render(<Harness initial={{ keys, selectedKey: 1 }} config={{ snapX: [500] }} onCommit={onCommit} />);
      down(96, 50);
      move(96, 30);
      up(96, 30);
      expect((onCommit.mock.lastCall![0] as KeyframeLayerState).keys[1]).toMatchObject({ t: 480, value: 7 });
    });

    it('leaves a key that starts outside xClamp where it is', () => {
      const onCommit = vi.fn();
      const onChange = vi.fn();
      render(<Harness initial={{ keys, selectedKey: 1 }} config={{ xClamp: [600, 1000] }} onCommit={onCommit} onChange={onChange} />);
      down(96, 50);
      move(150, 20);
      move(96, 50);
      up(96, 50);
      expect(onCommit).not.toHaveBeenCalled();
      down(96, 50);
      move(96, 30);
      up(96, 30);
      expect((onCommit.mock.lastCall![0] as KeyframeLayerState).keys[1]).toMatchObject({ t: 480, value: 7 });
    });

    it('still snaps once the pointer travels sideways', () => {
      const onCommit = vi.fn();
      render(<Harness initial={{ keys, selectedKey: 1 }} config={{ snapX: [500] }} onCommit={onCommit} />);
      down(96, 50);
      move(97, 50);
      up(97, 50);
      expect((onCommit.mock.lastCall![0] as KeyframeLayerState).keys[1]).toMatchObject({ t: 500, value: 5 });
    });
  });

  it('snaps a dragged key to a nearby snap time', () => {
    const onCommit = vi.fn();
    render(<Harness config={{ snapX: [600] }} onCommit={onCommit} />);
    down(100, 0);
    move(125, 0);
    up(125, 0);
    expect((onCommit.mock.calls[0][0] as KeyframeLayerState).keys[1].t).toBe(600);
  });

  it('lets alt defeat snapping', () => {
    const onCommit = vi.fn();
    render(<Harness config={{ snapX: [600] }} onCommit={onCommit} />);
    down(100, 0);
    move(125, 0, { altKey: true });
    up(125, 0);
    expect((onCommit.mock.calls[0][0] as KeyframeLayerState).keys[1].t).toBe(625);
  });

  it('clamps a dragged key to xClamp', () => {
    const onCommit = vi.fn();
    render(<Harness config={{ xClamp: [0, Infinity] }} onCommit={onCommit} />);
    down(100, 0);
    move(-50, 0);
    up(-50, 0);
    expect((onCommit.mock.calls[0][0] as KeyframeLayerState).keys.map((k) => k.t)).toEqual([0, 0, 1000]);
  });

  it('drops the drag without committing when the gesture is canceled', () => {
    const onCommit = vi.fn();
    const onChange = vi.fn();
    render(<Harness onCommit={onCommit} onChange={onChange} />);
    down(100, 0);
    move(150, 0);
    fireEvent.pointerCancel(document, { pointerId: 1 });
    expect(onCommit).not.toHaveBeenCalled();
    const last = onChange.mock.calls.at(-1)![0] as KeyframeLayerState;
    expect(last.drag).toBeNull();
    expect(last.keys).toBe(KEYS);
  });

  it('restores the selection a canceled key drag began from', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    down(100, 0);
    move(150, 0);
    fireEvent.keyDown(document, { key: 'Escape' });
    const last = onChange.mock.calls.at(-1)![0] as KeyframeLayerState;
    expect(last.selectedKey).toBeNull();
    expect(last.keys).toBe(KEYS);
  });
});

describe('createKeyframeLayer — segments', () => {
  it('selects the segment under a click on the curve, leaving the keys alone', () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    down(150, 25);
    const next = onCommit.mock.calls[0][0] as KeyframeLayerState;
    expect(next.selectedSegment).toBe(2);
    expect(next.keys).toBe(KEYS);
  });

  it('ignores a click well away from the curve', () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    down(150, 95);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('shows two handles on a selected bezier segment and none on another spec', () => {
    const { unmount } = render(<Harness initial={{ selectedSegment: 1 }} />);
    expect(document.querySelectorAll('[data-handle-index]')).toHaveLength(2);
    unmount();
    render(<Harness initial={{ selectedSegment: 2 }} />);
    expect(document.querySelectorAll('[data-handle-index]')).toHaveLength(0);
  });

  it('drags a bezier handle and commits the easing onto the key it runs into', () => {
    const onCommit = vi.fn();
    render(<Harness initial={{ selectedSegment: 1 }} onCommit={onCommit} />);
    // Handle 1 sits at t = 0.4 × 500 = 200, value 0 → plot (40, 100).
    down(40, 100);
    move(50, 50);
    up(50, 50);
    expect(onCommit).toHaveBeenCalledTimes(1);
    const next = onCommit.mock.calls[0][0] as KeyframeLayerState;
    expect(next.keys[1].easing).toEqual({ bezier: [0.5, 0.5, 0.2, 1] });
    expect(next.drag).toBeNull();
  });

  it('keeps the offset of a handle grabbed off center, so a sideways move leaves its y alone', () => {
    const onChange = vi.fn();
    render(<Harness initial={{ selectedSegment: 1 }} onChange={onChange} />);
    // Handle 1 sits at plot (40, 100); grab it 3 px above and move 1 px right: 5 ms of travel, none in value.
    down(40, 97);
    move(41, 97);
    const drag = (onChange.mock.lastCall![0] as KeyframeLayerState).drag!;
    expect(drag.kind).toBe('handle');
    const bezier = (drag as { bezier: readonly number[] }).bezier;
    expect(bezier[0]).toBeCloseTo(0.41);
    expect(bezier.slice(1)).toEqual([0, 0.2, 1]);
  });

  it('previews a handle dragged away and back on the segment\'s key after a key lands ahead of it', () => {
    const onChange = vi.fn();
    let setKeys: (f: (s: KeyframeLayerState) => KeyframeLayerState) => void = () => {};
    function Live(): ReactElement {
      const [state, setState] = useState<KeyframeLayerState>(() => ({ ...keyframeLayerState(KEYS), selectedSegment: 1 }));
      setKeys = setState;
      return (
        <LayeredCurveEditor width={200} height={100} xRange={[-200, 1000]} yRange={[0, 10]} history={false}>
          <KeyframeLayer label="x" state={state} onInput={(next) => { setState(next); onChange(next); }} />
        </LayeredCurveEditor>
      );
    }
    render(<Live />);
    // Over t -200..1000 a pixel is 6 ms: handle 1, at t 200 and value 0, sits at plot (400 / 6, 100).
    const hx = 400 / 6;
    down(hx, 100);
    act(() => setKeys((s) => ({ ...s, keys: [{ t: -100, value: 0 }, ...s.keys] })));
    move(hx + 10, 80);
    expect((onChange.mock.lastCall![0] as KeyframeLayerState).drag).toMatchObject({ kind: 'handle', segment: 2 });
    move(hx, 100);
    expect((onChange.mock.lastCall![0] as KeyframeLayerState).drag).toMatchObject({ kind: 'handle', segment: 2, bezier: [0.4, 0, 0.2, 1] });
  });

  it('commits nothing for a handle pressed and released without moving', () => {
    const onCommit = vi.fn();
    render(<Harness initial={{ selectedSegment: 1 }} onCommit={onCommit} />);
    down(40, 100);
    up(40, 100);
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('returns the same keys for a handle dropped where it started', () => {
    const state = { ...keyframeLayerState(KEYS), selectedSegment: 1 };
    const drag = { kind: 'handle' as const, segment: 1, bezier: [0.4, 0, 0.2, 1] as const };
    expect(applyKeyframeDrag({ ...state, drag }).keys).toBe(state.keys);
  });

  it('commits nothing for an arrow key the clamp leaves a handle in place for', () => {
    const onCommit = vi.fn();
    const keys = [KEYS[0], { ...KEYS[1], easing: { bezier: [1, 0.1, 0.2, 1] as const } }, KEYS[2]];
    render(<Harness initial={{ keys, selectedSegment: 1 }} onCommit={onCommit} />);
    fireEvent.keyDown(document.querySelector('[data-handle-index="0"]')!, { key: 'ArrowRight' });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('keeps a handle\'s y when it is dragged on a flat segment', () => {
    const state = {
      ...keyframeLayerState([{ t: 0, value: 5 }, { t: 1000, value: 5, easing: { bezier: [0.2, 0.9, 0.3, 1] as const } }]),
      selectedSegment: 1,
      drag: { kind: 'handle' as const, segment: 1, bezier: [0.2, 0.9, 0.3, 1] as const },
    };
    const next = withHandleAt(state, 1, 0, state.drag.bezier, { x: 300, y: 2 }, { xMin: 0, xMax: 1000, yMin: 0, yMax: 10 });
    expect(next.drag).toEqual({ kind: 'handle', segment: 1, bezier: [0.5, 0.9, 0.3, 1] });
  });

  it('draws the selected segment\'s handles from a key in flight', () => {
    render(<Harness initial={{ selectedSegment: 1 }} />);
    const stem = () => document.querySelectorAll('line:not([data-plot-element])')[1];
    // Drag the key at (500, 10), plot (100, 0), down to value 5.
    down(100, 0);
    move(100, 50);
    expect(Number(stem().getAttribute('y1'))).toBe(50);
    up(100, 50);
  });

  it('commits nothing for a vertical arrow on a flat segment\'s handle, and keeps its y on a sideways one', () => {
    const onCommit = vi.fn();
    const keys = [{ t: 0, value: 5 }, { t: 1000, value: 5, easing: { bezier: [0.2, 0.9, 0.3, 1] as const } }];
    render(<Harness initial={{ keys, selectedSegment: 1 }} onCommit={onCommit} />);
    const handle = () => document.querySelector('[data-handle-index="0"]')!;
    fireEvent.keyDown(handle(), { key: 'ArrowUp' });
    expect(onCommit).not.toHaveBeenCalled();
    fireEvent.keyDown(handle(), { key: 'ArrowUp', shiftKey: true });
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(onCommit).toHaveBeenCalledTimes(1);
    const next = onCommit.mock.calls[0][0] as KeyframeLayerState;
    const [x1, y1] = (next.keys[1].easing as { bezier: readonly number[] }).bezier;
    expect(x1).toBeCloseTo(0.21);
    expect(y1).toBe(0.9);
  });

  it('raises a handle on a falling segment with ArrowUp', () => {
    const keys = [KEYS[0], KEYS[1], { ...KEYS[2], easing: { bezier: [0.4, 0.5, 0.6, 0.5] as const } }];
    render(<Harness initial={{ keys, selectedSegment: 2 }} />);
    const handle = () => document.querySelector('[data-handle-index="0"]')!;
    const before = Number(handle().getAttribute('cy'));
    fireEvent.keyDown(handle(), { key: 'ArrowUp' });
    expect(Number(handle().getAttribute('cy'))).toBeLessThan(before);
  });

  it('previews a handle drag without resolving a fresh spec on every move', () => {
    const spy = vi.spyOn(geom, 'resolveEasing');
    render(<Harness initial={{ selectedSegment: 1 }} />);
    spy.mockClear();
    down(40, 100);
    for (let i = 0; i < 30; i++) move(40 + i, 100 - i);
    up(70, 70);
    const fresh = spy.mock.calls.filter(([spec]) =>
      typeof spec === 'object' && spec !== null && spec !== KEYS[1].easing);
    expect(fresh.length).toBeLessThan(5);
    spy.mockRestore();
  });
});

describe('createKeyframeLayer — keyboard', () => {
  it('nudges a focused key in time, ten times further with shift', () => {
    const onCommit = vi.fn();
    render(<Harness config={{ step: { x: 10 } }} onCommit={onCommit} />);
    const key = document.querySelector('[data-keyframe-index="1"]')!;
    fireEvent.keyDown(key, { key: 'ArrowRight' });
    expect((onCommit.mock.calls[0][0] as KeyframeLayerState).keys[1].t).toBe(510);
    fireEvent.keyDown(document.querySelector('[data-keyframe-index="1"]')!, { key: 'ArrowLeft', shiftKey: true });
    expect((onCommit.mock.calls[1][0] as KeyframeLayerState).keys[1].t).toBe(410);
  });

  it('nudges a focused key in value with the vertical arrows', () => {
    const onCommit = vi.fn();
    render(<Harness config={{ step: { y: 0.5 } }} onCommit={onCommit} />);
    fireEvent.keyDown(document.querySelector('[data-keyframe-index="2"]')!, { key: 'ArrowUp' });
    expect((onCommit.mock.calls[0][0] as KeyframeLayerState).keys[2].value).toBe(5.5);
  });

  it('moves a key the way the arrow points on inverted axes', () => {
    const onCommit = vi.fn();
    render(<Harness config={{ step: { x: 10, y: 0.5 } }} xRange={[1000, 0]} yRange={[10, 0]} onCommit={onCommit} />);
    fireEvent.keyDown(document.querySelector('[data-keyframe-index="1"]')!, { key: 'ArrowRight' });
    expect((onCommit.mock.calls[0][0] as KeyframeLayerState).keys[1].t).toBe(490);
    fireEvent.keyDown(document.querySelector('[data-keyframe-index="1"]')!, { key: 'ArrowUp' });
    expect((onCommit.mock.calls[1][0] as KeyframeLayerState).keys[1].value).toBe(9.5);
  });

  it('reports nothing for Enter on the key or segment already selected', () => {
    const onCommit = vi.fn();
    render(<Harness initial={{ selectedKey: 1, selectedSegment: 1 }} onCommit={onCommit} />);
    fireEvent.keyDown(document.querySelector('[data-keyframe-index="1"]')!, { key: 'Enter' });
    fireEvent.keyDown(document.querySelector('[data-segment-index="1"]')!, { key: 'Enter' });
    expect(onCommit).not.toHaveBeenCalled();
  });

  it('selects a focused segment with Enter', () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    fireEvent.keyDown(document.querySelector('[data-segment-index="1"]')!, { key: 'Enter' });
    expect((onCommit.mock.calls[0][0] as KeyframeLayerState).selectedSegment).toBe(1);
  });

  it('leaves keys it does not handle to the page', () => {
    const outer = vi.fn();
    render(<div onKeyDown={(e) => outer(e.key, e.defaultPrevented)}><Harness /></div>);
    fireEvent.keyDown(document.querySelector('[data-keyframe-index="1"]')!, { key: 'Delete' });
    expect(outer).toHaveBeenCalledWith('Delete', false);
  });
});

describe('createKeyframeLayer — a modifier over a still pointer', () => {
  it('lets alt pressed and released mid-drag defeat and restore the snap without a move', () => {
    const onCommit = vi.fn();
    const onChange = vi.fn();
    render(<Harness config={{ snapX: [600] }} onChange={onChange} onCommit={onCommit} />);
    const dragT = (): number | undefined => {
      const d = (onChange.mock.calls.at(-1)![0] as KeyframeLayerState).drag;
      return d?.kind === 'key' ? d.t : undefined;
    };
    down(100, 0);
    move(125, 0);
    expect(dragT()).toBe(600);
    fireEvent.keyDown(window, { key: 'Alt', altKey: true });
    expect(dragT()).toBe(625);
    fireEvent.keyUp(window, { key: 'Alt', altKey: false });
    expect(dragT()).toBe(600);
    fireEvent.keyDown(window, { key: 'Alt', altKey: true });
    up(125, 0);
    expect((onCommit.mock.calls[0][0] as KeyframeLayerState).keys[1].t).toBe(625);
  });
});
