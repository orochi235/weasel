import { afterAll, afterEach, beforeAll, describe, expect, onTestFinished, test, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { arcShape, lineShape, runPlaces, runPlaceAt, trackRun, type TrackShape } from '@weasel-js/geom';
import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs';
import { Along, arcInBox } from '../../Along';
import { isApplePlatform } from '@weasel-js/gestures';
import { PrefsBar } from '../../PrefsBar/PrefsBar';
import { Bar } from '../Bar';
import { BarMenu } from './BarMenu';
import { FitLabel } from '../../FitLabel/FitLabel';
import { rowRun } from '../../Along/rowRun';
import alongStyles from '../../Along/Along.module.css';

// jsdom lays nothing out: an Along is 200 by 200 untransformed and every other element 40 wide; every box is 200 by
// 200 at (0, 0).
const realRect = Element.prototype.getBoundingClientRect;
const realOffset = ['offsetWidth', 'offsetHeight'].map((k) => [k, Object.getOwnPropertyDescriptor(HTMLElement.prototype, k)!] as const);
const isAlong = (el: HTMLElement) => el.classList.contains(alongStyles.along!);
/** Set, every element but the Along has no layout box, as under `display: none`. */
let hidden = false;
beforeAll(() => {
  Element.prototype.getBoundingClientRect = function box() {
    return { x: 0, y: 0, left: 0, top: 0, right: 200, bottom: 200, width: 200, height: 200, toJSON: () => {} } as DOMRect;
  };
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get(this: HTMLElement) { return isAlong(this) ? 200 : hidden ? 0 : 40; } });
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get(this: HTMLElement) { return isAlong(this) ? 200 : 0; } });
});
afterAll(() => {
  Element.prototype.getBoundingClientRect = realRect;
  for (const [k, d] of realOffset) Object.defineProperty(HTMLElement.prototype, k, d);
});
afterEach(cleanup);

const action = (name: string): PrefLeaf => ({ kind: 'action', name, description: '', default: undefined, action: `edit.${name}` }) as PrefLeaf;
const actions = (...names: string[]): PrefGroup => ({ name: 'Tools', children: Object.fromEntries(names.map((n) => [n, action(n)])) });
const six = actions('a', 'b', 'c', 'd', 'e', 'f');

const placed = (el: Element) => {
  const style = (el as HTMLElement).style;
  return { x: Number.parseFloat(style.getPropertyValue('--at-x')), y: Number.parseFloat(style.getPropertyValue('--at-y')), angle: Number.parseFloat(style.getPropertyValue('--at-angle')) };
};
const items = (): Element[] => Array.from(screen.getByRole('toolbar').querySelectorAll(':scope > [data-bar-item]'));
const more = (): Element => screen.getByRole('toolbar').querySelector(':scope > [data-bar-more]')!;

function expectAt(el: Element, shape: TrackShape, g: number) {
  const want = trackRun(shape).at(g);
  const got = placed(el);
  expect(got.x).toBeCloseTo(want.point.x);
  expect(got.y).toBeCloseTo(want.point.y);
  expect(got.angle).toBeCloseTo(want.angle);
}

describe('Bar along a curve', () => {
  test('on a shape a field sits on the run, as on a straight bar', () => {
    const schema: PrefGroup = { name: 'Tools', children: { width: { kind: 'number', name: 'Width', description: '', default: 4 }, undo: action('Undo') } };
    render(<Along shape={arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 })}><PrefsBar schema={schema} values={{ width: 4 }} label="Tools" /></Along>);
    expect(screen.getByRole('toolbar')).toHaveAttribute('data-shape', 'arc');
    expect(screen.getByRole('spinbutton', { name: 'Width' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Width' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
  });

  test('a separator on the line stands across the run', () => {
    const rule: PrefLeaf = { kind: 'separator', name: '', description: '', default: undefined } as PrefLeaf;
    const schema: PrefGroup = { name: 'Tools', children: { a: action('a'), rule, b: action('b') } };
    render(<Along shape={arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 })}><PrefsBar schema={schema} label="Tools" /></Along>);
    expect(screen.getByRole('separator')).toHaveAttribute('aria-orientation', 'vertical');
  });

  test("a lone item sits at the run's middle, tipped", () => {
    const shape = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 0, end: 90 });
    render(<Along shape={shape}><PrefsBar schema={actions('Undo')} label="Tools" /></Along>);
    expect(trackRun(shape).at(0.5).angle).toBeCloseTo(45);
    expectAt(items()[0]!, shape, 0.5);
  });

  test('a straight bar on a line shape keeps its flex line', () => {
    render(<Along shape={lineShape({ x: 0, y: 0 }, { x: 200, y: 0 })}><PrefsBar schema={actions('Undo', 'Redo')} label="Tools" /></Along>);
    const bar = screen.getByRole('toolbar');
    expect(bar).not.toHaveAttribute('data-shape');
    expect(bar.getAttribute('aria-orientation')).toBe('horizontal');
    expect(bar.querySelector('[style*="--at-x"]')).toBeNull();
  });

  test('menu mode keeps what fits along the arc, give or take RUN_SLACK, and puts More last along the run', () => {
    const shape = arcShape({ center: { x: 100, y: 100 }, radius: 100, start: 315, end: 45 });
    expect(shape.length).toBeCloseTo(157.08, 2);
    render(<Along shape={shape}><PrefsBar schema={six} overflow="menu" label="Tools" /></Along>);
    const kept = items();
    // Three items and More take 160, under 3 over the arc.
    expect(kept.map((el) => el.getAttribute('data-bar-item'))).toEqual(['a', 'b', 'c']);
    const xs = kept.map((el) => placed(el).x);
    expect(placed(more()).x).toBeGreaterThan(Math.max(...xs));
    expect(xs[0]!).toBeLessThan(xs[1]!);
    fireEvent.click(within(more() as HTMLElement).getByRole('button', { name: 'More' }));
    const menu = screen.getByRole('dialog', { name: 'More' });
    expect(within(menu).getAllByRole('button').map((b) => b.textContent)).toEqual(['d', 'e', 'f']);
  });

  test("menu mode opens a defaultOpen menu once, not again as its cell folds, comes back, and folds again", () => {
    const VIEW: PrefGroup = { name: 'View', description: '', as: 'menu', children: { grid: { kind: 'boolean', name: 'Grid', description: '', default: false } } as PrefGroup['children'] };
    const long = arcShape({ center: { x: 100, y: 100 }, radius: 100, start: 270, end: 90 });
    const short = arcShape({ center: { x: 100, y: 100 }, radius: 100, start: 330, end: 30 });
    const bar = (shape: TrackShape) => (
      <Along shape={shape}>
        <Bar label="Tools" overflow="menu">
          <button key="a" type="button">a</button>
          <button key="b" type="button">b</button>
          <BarMenu key="view" label="View" schema={VIEW} values={() => false} onChange={() => {}} defaultOpen />
        </Bar>
      </Along>
    );
    const { rerender } = render(bar(long));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    act(() => { const view = screen.getByRole('button', { name: /View/ }); fireEvent.pointerDown(view, { button: 0 }); fireEvent.click(view, { detail: 1 }); });
    expect(screen.queryByRole('menu')).toBeNull();
    rerender(bar(short));
    expect(more()).not.toBeNull();
    expect(screen.queryByRole('menu')).toBeNull();
    rerender(bar(long));
    expect(screen.queryByRole('menu')).toBeNull();
    rerender(bar(short));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  test('menu mode on a closed run gives its seam no slack, so the last item folds rather than overlap the first', () => {
    // Six items take 240: on an open run 236 long they would sit whole, overhanging its ends by 2 each.
    const ring = arcShape({ center: { x: 100, y: 100 }, radius: 236 / (2 * Math.PI), start: 0, end: 360 });
    expect([ring.closed, ring.length]).toEqual([true, expect.closeTo(236)]);
    render(<Along shape={ring}><PrefsBar schema={six} overflow="menu" label="Tools" /></Along>);
    expect(items().map((el) => el.getAttribute('data-bar-item'))).toEqual(['a', 'b', 'c', 'd']);
    expect(more()).not.toBeNull();
  });

  test('menu mode keeps what it folded while its items have no layout box, rather than reading them as 0 long', () => {
    const shape = arcShape({ center: { x: 100, y: 100 }, radius: 100, start: 315, end: 45 });
    const { rerender } = render(<Along shape={shape}><PrefsBar schema={six} overflow="menu" label="Tools" /></Along>);
    expect(items().map((el) => el.getAttribute('data-bar-item'))).toEqual(['a', 'b', 'c']);
    hidden = true;
    onTestFinished(() => { hidden = false; });
    rerender(<Along shape={shape}><PrefsBar schema={six} overflow="menu" label="Tools" /></Along>);
    expect(items().map((el) => el.getAttribute('data-bar-item'))).toEqual(['a', 'b', 'c']);
  });

  test('right to left, menu mode starts the run at its right end and puts More at its left', () => {
    const shape = arcShape({ center: { x: 100, y: 100 }, radius: 100, start: 315, end: 45 });
    render(<div dir="rtl"><Along shape={shape}><PrefsBar schema={six} overflow="menu" label="Tools" /></Along></div>);
    const xs = items().map((el) => placed(el).x);
    expect(xs[0]!).toBeGreaterThan(xs[1]!);
    expect(placed(more()).x).toBeLessThan(Math.min(...xs));
    expect(placed(items()[0]!).angle).toBeGreaterThan(0);
  });

  test("an arc too short for any item keeps the More button alone at the run's center, holding every item", () => {
    const shape = arcShape({ center: { x: 100, y: 100 }, radius: 10, start: 315, end: 45 });
    render(<Along shape={shape}><PrefsBar schema={six} overflow="menu" label="Tools" /></Along>);
    expect(items()).toEqual([]);
    expectAt(more(), shape, 0.5);
    fireEvent.click(within(more() as HTMLElement).getByRole('button', { name: 'More' }));
    expect(within(screen.getByRole('dialog', { name: 'More' })).getAllByRole('button')).toHaveLength(6);
  });

  test('a Bar inside Along follows its arc and its align', () => {
    render(
      <Along arc={{ start: 270, end: 90 }} align="start">
        <PrefsBar schema={actions('Undo', 'Redo')} label="Tools" />
      </Along>,
    );
    const shape = arcShape(arcInBox({ start: 270, end: 90 }, { width: 200, height: 200 }));
    const run = trackRun(shape);
    const spots = runPlaces([40, 40], 0, run.length, 'start', 0);
    expect(screen.getByRole('toolbar')).toHaveAttribute('data-shape', 'arc');
    expectAt(items()[0]!, shape, spots[0]!.center / run.length);
    expectAt(items()[1]!, shape, spots[1]!.center / run.length);
  });

  describe("the arc's direction sets which end the first item sits at", () => {
    const firstX = (arc: { start: number; end: number; direction?: 'cw' | 'ccw' }, dir?: 'rtl') => {
      render(
        <div dir={dir}>
          <Along arc={arc} align="start">
            <PrefsBar schema={actions('a', 'b')} label="Tools" />
          </Along>
        </div>,
      );
      const [a, b] = items().map((el) => placed(el));
      cleanup();
      return { a: a!, b: b! };
    };

    test('a clockwise top arc starts at its left end, a counterclockwise one at its right', () => {
      const cw = firstX({ start: 270, end: 90 });
      const ccw = firstX({ start: 90, end: 270, direction: 'ccw' });
      expect(cw.a.x).toBeLessThan(cw.b.x);
      expect(ccw.a.x).toBeGreaterThan(ccw.b.x);
      expect(ccw.a.x).toBeCloseTo(200 - cw.a.x);
    });

    test('a clockwise bottom arc starts at its right end, each item still upright', () => {
      const { a, b } = firstX({ start: 90, end: 270 });
      expect(a.x).toBeGreaterThan(b.x);
      expect(a.y).toBeGreaterThan(100);
      for (const p of [a, b]) expect(Math.abs(p.angle)).toBeLessThan(90);
    });

    test('right to left mirrors it: a clockwise top arc starts at its right end', () => {
      const { a, b } = firstX({ start: 270, end: 90 }, 'rtl');
      expect(a.x).toBeGreaterThan(b.x);
    });

    test('on a clockwise bottom arc Alt+Right moves an item toward the screen\'s right, ahead of the one before it', () => {
      const onReorder = vi.fn();
      render(
        <Along arc={{ start: 90, end: 270 }} align="start">
          <PrefsBar schema={actions('a', 'b', 'c')} label="Tools" onReorder={onReorder} />
        </Along>,
      );
      const b = items()[1]!;
      const control = b.querySelector<HTMLElement>('button') ?? (b as HTMLElement);
      fireEvent.keyDown(control, { key: 'ArrowRight', altKey: true });
      expect(onReorder).toHaveBeenCalledWith({ '': ['b', 'a', 'c'] });
    });
  });
});

describe('Bar along a curve: popovers open away from the center', () => {
  const sideOfItem = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Width' }));
    return document.querySelector('[data-weasel-overlay]')!.getAttribute('data-placement');
  };
  const width: PrefGroup = { name: 'Tools', children: { width: { name: 'Width', as: 'panel', children: { w: { kind: 'number', name: 'W', description: '', default: 4 } as PrefLeaf } } } };

  test('an item on the top of a ring opens its popover upward', () => {
    render(<Along shape={arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 })}><PrefsBar schema={width} values={{ width: 4 }} label="Tools" /></Along>);
    expect(sideOfItem()).toBe('top');
  });

  test('an item on the bottom of a ring, whose run is flipped, opens its popover downward', () => {
    const shape = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 120, end: 240 });
    expect(trackRun(shape).flipped).toBe(true);
    render(<Along shape={shape}><PrefsBar schema={width} values={{ width: 4 }} label="Tools" /></Along>);
    expect(sideOfItem()).toBe('bottom');
  });
});

describe('Bar along a curve: scroll mode', () => {
  // 157 px of arc holding seven 40 px items: a to d, a divider, then e and f.
  const shape = arcShape({ center: { x: 100, y: 100 }, radius: 100, start: 315, end: 45 });
  const schema: PrefGroup = { name: 'Tools', children: { ...actions('a', 'b', 'c', 'd').children, more: actions('e', 'f') } };
  const marks = () => Array.from(screen.getByRole('toolbar').querySelectorAll('[data-more-past]')).map((el) => el.getAttribute('data-more-past'));
  const turn = (at: string) => Number.parseFloat((screen.getByRole('toolbar').querySelector(`[data-more-past='${at}']`) as HTMLElement).style.getPropertyValue('--at-angle'));
  /** The wheel glides the run; this runs its frames until it lands. */
  const wheel = (deltaY: number) => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    fireEvent.wheel(screen.getByRole('toolbar'), { deltaY });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
  };
  /** Where a chevron `out` px past an end of the run sits: on round the arc, clear of the item fading there. */
  const pastEnd = (out: number) => runPlaceAt(trackRun(shape), out < 0 ? out : trackRun(shape).length + out, 0, 'follow');

  test('items past the end are marked past, dividers included, and a chevron points out of that end', () => {
    render(<Along shape={shape}><PrefsBar schema={schema} label="Tools" /></Along>);
    const divider = screen.getByRole('toolbar').querySelector(':scope > [role="separator"]')!;
    expect(divider).toHaveAttribute('data-clipped', 'past');
    expect(items().at(-1)).toHaveAttribute('data-clipped', 'past');
    expect(marks()).toEqual(['end']);
    expect(turn('end')).toBeCloseTo(pastEnd(10).angle - 90);
  });

  test('right to left, the chevron past the end sits at the left and points out of it', () => {
    render(<div dir="rtl"><Along shape={shape}><PrefsBar schema={schema} label="Tools" /></Along></div>);
    expect(marks()).toEqual(['end']);
    const end = runPlaceAt(trackRun(shape, 0, 1, { direction: 'rtl' }), trackRun(shape).length + 10, 0, 'follow');
    expect(end.point.x).toBeLessThan(shape.at(0.5).point.x);
    expect(turn('end')).toBeCloseTo(end.angle + 90);
  });

  test('the wheel scrolls the run, moving the chevron to the start', () => {
    render(<Along shape={shape}><PrefsBar schema={schema} label="Tools" /></Along>);
    wheel(1000);
    expect(items()[0]).toHaveAttribute('data-clipped', 'past');
    expect(items().at(-1)).toHaveAttribute('data-clipped', 'none');
    expect(marks()).toEqual(['start']);
    expect(turn('start')).toBeCloseTo(pastEnd(-10).angle + 90);
  });

  test('an item part past an end slides on round the arc, fading by how much of it is off the run', () => {
    render(<Along shape={shape}><PrefsBar schema={schema} label="Tools" /></Along>);
    // 30 px back, `a` (0..40, no gap in jsdom) spans -30..10: its middle is 10 px before the run's start.
    wheel(30);
    const a = items()[0]!;
    expect(a).toHaveAttribute('data-clipped', 'part');
    const want = runPlaceAt(trackRun(shape), -10, 0, 'follow');
    const got = placed(a);
    expect(got.x).toBeCloseTo(want.point.x);
    expect(got.y).toBeCloseTo(want.point.y);
    expect(got.angle).toBeCloseTo(want.angle);
    expect(Number.parseFloat((a as HTMLElement).style.getPropertyValue('--along-shown'))).toBeCloseTo(0.25);
    // Wholly past the end and hidden, `f` waits at the end instead of reaching out past the bar's box.
    const f = items().at(-1)!;
    expect(f).toHaveAttribute('data-clipped', 'past');
    expect(placed(f).x).toBeCloseTo(trackRun(shape).at(1).point.x);
  });

  test('Tab reaching an item past the end brings it into view', () => {
    render(<Along shape={shape}><PrefsBar schema={schema} label="Tools" /></Along>);
    const f = screen.getByRole('button', { name: 'f' });
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    act(() => f.focus());
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(f.closest('[data-bar-item]')).toHaveAttribute('data-clipped', 'none');
  });

  test('menu mode draws no band and no chevrons', () => {
    render(<Along shape={shape}><PrefsBar schema={schema} overflow="menu" label="Tools" /></Along>);
    expect(marks()).toEqual([]);
    expect(screen.getByRole('toolbar').querySelector(':scope > svg path')).toBeNull();
  });
});

describe('Bar along a curve: dragging the run', () => {
  const shape = arcShape({ center: { x: 100, y: 100 }, radius: 100, start: 315, end: 45 });
  const run = trackRun(shape);
  // Groups that open, so each item is a popover trigger.
  const panel = (name: string): PrefGroup => ({ name, as: 'panel', children: { v: { kind: 'number', name: `${name} value`, description: '', default: 4 } as PrefLeaf } });
  const fields: PrefGroup = { name: 'Tools', children: Object.fromEntries(['n1', 'n2', 'n3', 'n4', 'n5', 'n6'].map((n) => [n, panel(n)])) };
  const values = Object.fromEntries(Object.keys(fields.children).map((n) => [n, 4]));

  afterEach(() => {
    vi.useRealTimers();
  });

  test('marks an overflowing run so touch drags it rather than panning the page', () => {
    render(<Along shape={shape}><PrefsBar schema={fields} values={values} label="Tools" /></Along>);
    expect(screen.getByRole('toolbar')).toHaveAttribute('data-scrolls');
    cleanup();
    render(<Along shape={shape}><PrefsBar schema={fields} values={values} overflow="menu" label="Tools" /></Along>);
    expect(screen.getByRole('toolbar')).not.toHaveAttribute('data-scrolls');
  });

  // A touch held long raises no click after its release, and react-aria then clicks the trigger itself 80 ms on.
  test.each([['with', true], ['without', false]])('a drag that starts on a popover trigger scrolls the run and opens nothing, %s a click after it', (_, clicks) => {
    vi.useFakeTimers();
    // A proxy for the browser: jsdom's setPointerCapture does nothing, so the retargeting it would do is played here —
    // once an element captures the pointer, the release and its click go to that element, not the one under the pointer.
    let captor: Element | null = null;
    const proto = Element.prototype as { setPointerCapture?: Element['setPointerCapture'] };
    const real = proto.setPointerCapture;
    proto.setPointerCapture = function capture(this: Element) {
      captor = this;
    };
    onTestFinished(() => {
      proto.setPointerCapture = real;
    });
    render(<Along shape={shape}><PrefsBar schema={fields} values={values} label="Tools" /></Along>);
    const trigger = screen.getByRole('button', { name: 'n2' });
    const at = (g: number) => {
      const { point } = run.at(g);
      return { pointerId: 1, button: 0, pointerType: 'mouse', pressure: 0.5, clientX: point.x, clientY: point.y };
    };
    fireEvent.pointerDown(trigger, { ...at(0.5), buttons: 1 });
    fireEvent.pointerMove(document, { ...at(0.3), buttons: 1 });
    const released = captor ?? trigger;
    fireEvent.pointerUp(released, { ...at(0.3), buttons: 0 });
    if (clicks) fireEvent.click(released, { button: 0 });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(items()[0]).not.toHaveAttribute('data-clipped', 'none');
  });

  test('a Cmd-press does not scroll the run, and a plain drag still does', () => {
    const mod = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };
    render(<Along shape={shape}><PrefsBar schema={fields} values={values} label="Tools" onReorder={() => {}} /></Along>);
    const trigger = screen.getByRole('button', { name: 'n2' });
    const at = (g: number) => {
      const { point } = run.at(g);
      return { pointerId: 1, button: 0, pointerType: 'mouse', pressure: 0.5, clientX: point.x, clientY: point.y };
    };
    const drag = (mods: object) => {
      fireEvent.pointerDown(trigger, { ...at(0.5), buttons: 1, ...mods });
      fireEvent.pointerMove(document, { ...at(0.3), buttons: 1, ...mods });
      fireEvent.pointerUp(document, { ...at(0.3), buttons: 0, ...mods });
    };
    drag(mod);
    expect(items()[0]).toHaveAttribute('data-clipped', 'none');
    drag({});
    expect(items()[0]).not.toHaveAttribute('data-clipped', 'none');
  });
});

describe('a fitted bar along a curve', () => {
  const shape = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 });
  const cells = (n: number) => Array.from({ length: n }, (_, i) => <button key={`k${i}`} type="button"><FitLabel forms={[`Long${i}`, `S${i}`]} /></button>);

  test('shortens its labels together once its items overrun the run', () => {
    render(<Along shape={shape}><Bar label="Tools" fit>{cells(6)}</Bar></Along>);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['S0', 'S1', 'S2', 'S3', 'S4', 'S5']);
  });

  test('keeps the full labels while the run holds every item', () => {
    render(<Along shape={shape}><Bar label="Tools" fit>{cells(3)}</Bar></Along>);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Long0', 'Long1', 'Long2']);
  });

  test('a status strip on a curve is still a footer, and a strip or wrap it cannot draw there warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    onTestFinished(() => warn.mockRestore());
    const arc = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 });
    const { container } = render(<Along shape={arc}><Bar framed="status" wrap><span>x</span></Bar></Along>);
    expect(container.querySelector('footer')).not.toBeNull();
    expect(warn.mock.calls.map(([m]) => String(m)).join('\n')).toMatch(/framed.*wrap|wrap.*framed/s);
  });
});

test('a trailing curved spacer does not fold the last control', () => {
  const shape = arcShape({ center: { x: 100, y: 100 }, radius: 52, start: 315, end: 45 });
  render(<Along shape={shape}><Bar label="Tools" overflow="menu"><button>Undo</button><button>Save</button><Bar.Spacer /></Bar></Along>);
  expect(items()).toHaveLength(2);
  expect(more()).toBeNull();
});

test.each([false, true])('pushes an end group to the far end of a curved bar with rtl=%s', (rtl) => {
  const shape = arcShape({ center: { x: 100, y: 100 }, radius: 100, start: 315, end: 45 });
  render(
    <div dir={rtl ? 'rtl' : 'ltr'}>
      <Along shape={shape}><Bar label="Tools"><button>Undo</button><Bar.Group end><button>Save</button></Bar.Group></Bar></Along>
    </div>,
  );
  const run = trackRun(shape);
  const directed = rowRun(shape, rtl ? 'rtl' : 'ltr');
  expect(placed(items()[0]!).x).toBeCloseTo(directed.at(20 / run.length).point.x);
  expect(placed(items().at(-1)!).x).toBeCloseTo(directed.at(1 - 20 / run.length).point.x);
});

test('disabling a curved bar closes More and disables its button', async () => {
  const shape = arcShape({ center: { x: 100, y: 100 }, radius: 10, start: 315, end: 45 });
  const bar = (disabled: boolean) => <Along shape={shape}><Bar label="Tools" overflow="menu" disabled={disabled}><button>Undo</button><button>Save</button></Bar></Along>;
  const { rerender } = render(bar(false));
  await userEvent.click(screen.getByRole('button', { name: 'More' }));
  expect(await screen.findByRole('dialog', { name: 'More' })).toBeInTheDocument();
  rerender(bar(true));
  expect(screen.queryByRole('dialog', { name: 'More' })).toBeNull();
  expect(screen.getByRole('button', { name: 'More' })).toBeDisabled();
  rerender(bar(false));
  expect(screen.queryByRole('dialog', { name: 'More' })).toBeNull();
});

describe('a Cmd-drag on a scrolled curved bar', () => {
  const seven = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const mod = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };
  /** Seven 40 px cells on `shape`, scrolled 100 px, so `a` to `g` are centered 40 px apart from -80 px. */
  const drag = (shape: TrackShape, key: string, path: number[]) => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] });
    onTestFinished(() => { vi.useRealTimers(); });
    const onReorder = vi.fn();
    render(<Along shape={shape}><Bar label="Tools" onReorder={onReorder}>{seven.map((k) => <button key={k} type="button">{k}</button>)}</Bar></Along>);
    fireEvent.wheel(screen.getByRole('toolbar'), { deltaY: 100 });
    act(() => { vi.advanceTimersByTime(1000); });
    const at = (px: number) => {
      const { point } = runPlaceAt(rowRun(shape), px, 0, shape.closed ? 'follow' : 'extend');
      return { pointerId: 1, button: 0, pointerType: 'mouse', clientX: point.x, clientY: point.y, ...mod };
    };
    fireEvent.pointerDown(screen.getByRole('button', { name: key }), { ...at(path[0]!), buttons: 1 });
    for (const px of path.slice(1)) fireEvent.pointerMove(document, { ...at(px), buttons: 1 });
    fireEvent.pointerUp(document, { ...at(path.at(-1)!), buttons: 0 });
    return (onReorder.mock.calls[0]?.[0] as Record<string, string[]> | undefined)?.['']?.join('');
  };

  test('lands beside the visible cell it is let go by, not among those scrolled past the start', () => {
    const open = arcShape({ center: { x: 100, y: 100 }, radius: 100, start: 315, end: 45 });
    expect(drag(open, 'e', [80, 40, 10, -10])).toBe('abecdfg');
  });

  test.each<[string, string, number[], string]>([
    ['forward', 'f', [120, 140, 155, 170, 175], 'abcdegf'],
    ['backward', 'd', [40, 20, 5, -10], 'abdcefg'],
  ])('crosses the seam of a closed run %s, landing beside the cell under it', (_, key, path, order) => {
    const closed = arcShape({ center: { x: 100, y: 100 }, radius: 160 / (2 * Math.PI), start: 0, end: 360 });
    expect([closed.closed, closed.length]).toEqual([true, expect.closeTo(160)]);
    expect(drag(closed, key, path)).toBe(order);
  });
});
