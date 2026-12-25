import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { arcShape, trackRun } from '@weasel-js/geom';
import { Along } from '../Along';
import alongStyles from '../Along/Along.module.css';
import { SegmentedBar } from './SegmentedBar';
import seg from './segmentedControl.module.css';

// jsdom lays nothing out: every segment is 40 wide and every box 200 by 200 at (0, 0).
const realRect = Element.prototype.getBoundingClientRect;
const realWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')!;
beforeAll(() => {
  Element.prototype.getBoundingClientRect = function box() {
    return { x: 0, y: 0, left: 0, top: 0, right: 200, bottom: 200, width: 200, height: 200, toJSON: () => {} } as DOMRect;
  };
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get(this: HTMLElement) { return this.classList.contains(alongStyles.along!) ? 200 : 40; } });
});
afterAll(() => {
  Element.prototype.getBoundingClientRect = realRect;
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', realWidth);
});
afterEach(cleanup);

const shape = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 300, end: 60 });
const run = trackRun(shape);
const ITEMS = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
  { value: 'c', label: 'C' },
];

const at = (el: Element) => {
  const style = (el as HTMLElement).style;
  return { x: Number.parseFloat(style.getPropertyValue('--at-x')), y: Number.parseFloat(style.getPropertyValue('--at-y')) };
};

function Toggle({ initial = 'b', variant }: { initial?: string; variant?: 'flat' | 'minimal' }) {
  const [value, setValue] = useState<string | null>(initial);
  return (
    <Along shape={shape}>
      <SegmentedBar aria-label="Pick" items={ITEMS} value={value} onChange={setValue} variant={variant} />
    </Along>
  );
}

describe('segmented controls along a curve', () => {
  test('move focus along the one line they are drawn on, though given columns', () => {
    const four = [...ITEMS, { value: 'd', label: 'D' }];
    render(
      <Along shape={shape}>
        <SegmentedBar mode="multiple" columns={2} aria-label="Pick" items={four} value={[]} onChange={() => {}} />
      </Along>,
    );
    const buttons = screen.getAllByRole('button');
    buttons[0]!.focus();
    fireEvent.keyDown(buttons[0]!, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(buttons[1]);
  });

  test('lay their segments edge to edge along the run, centered on it', () => {
    render(<Toggle />);
    const radios = screen.getAllByRole('radio');
    radios.forEach((radio, i) => {
      const want = run.at((run.length / 2 + (i - 1) * 40) / run.length).point;
      expect(at(radio).x).toBeCloseTo(want.x);
      expect(at(radio).y).toBeCloseTo(want.y);
    });
    expect(screen.getByRole('radiogroup')).toHaveAttribute('data-shape', 'arc');
  });

  test('stroke the well along the run and the lit segment as a stretch of it, not as a box', () => {
    render(<Toggle />);
    const group = screen.getByRole('radiogroup');
    const lit = group.querySelectorAll('[data-lit]');
    expect(lit).toHaveLength(1);
    expect(lit[0]).toHaveAttribute('data-lit', 'on');
    expect(lit[0]!.getAttribute('d')).toMatch(/^M .* A /);
    const selected = screen.getByRole('radio', { checked: true });
    expect(selected).toHaveAttribute('data-state', 'on');
    expect(selected.className).not.toContain(seg.segmentSelected);
  });

  test('a mixed segment is stroked as mixed', () => {
    render(
      <Along shape={shape}>
        <SegmentedBar mode="multiple" aria-label="Style" items={ITEMS} value={['a']} mixedValues={['c']} onChange={() => {}} />
      </Along>,
    );
    const lit = [...screen.getByRole('group').querySelectorAll('[data-lit]')].map((el) => el.getAttribute('data-lit'));
    expect(lit).toEqual(['on', 'mixed']);
  });

  test('the arrow keys move the selection along the run', () => {
    render(<Toggle />);
    const b = screen.getByRole('radio', { name: 'B' });
    b.focus();
    fireEvent.keyDown(b, { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: 'C' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('radiogroup').querySelector('[data-lit]')!.getAttribute('d')).not.toBe('');
  });

  describe("on a clockwise bottom arc, whose first segment sits at the right, arrows follow the screen", () => {
    const bottom = arcShape({ center: { x: 100, y: 100 }, radius: 80, start: 90, end: 270 });

    test('single: Right selects the segment on the right', () => {
      render(
        <Along shape={bottom}>
          <SegmentedBar aria-label="Pick" items={ITEMS} value="b" onChange={() => {}} />
        </Along>,
      );
      const [a, b] = ['A', 'B'].map((name) => screen.getByRole('radio', { name }));
      expect(at(a!).x).toBeGreaterThan(at(b!).x);
      b!.focus();
      fireEvent.keyDown(b!, { key: 'ArrowRight' });
      expect(a).toHaveFocus();
      fireEvent.keyDown(a!, { key: 'ArrowLeft' });
      expect(b).toHaveFocus();
    });

    test('momentary: Right focuses the button on the right', () => {
      render(
        <Along shape={bottom}>
          <SegmentedBar mode="momentary" aria-label="Do" items={ITEMS.map((item) => ({ ...item, onAction: () => {} }))} />
        </Along>,
      );
      const [a, b] = ['A', 'B'].map((name) => screen.getByRole('button', { name }));
      b!.focus();
      fireEvent.keyDown(b!, { key: 'ArrowRight' });
      expect(a).toHaveFocus();
    });
  });

  test.each(['flat', 'minimal'] as const)("the %s variant draws no well and keeps each segment's own box", (variant) => {
    render(<Toggle variant={variant} />);
    expect(screen.getByRole('radiogroup').querySelector('svg [data-lit]')).toBeNull();
    expect(screen.getByRole('radio', { checked: true }).className).toContain(seg.segmentSelected);
  });

  test('momentary and each modes follow the run too', () => {
    render(
      <Along shape={shape}>
        <SegmentedBar mode="momentary" aria-label="Do" items={[{ value: 'x', label: 'X', onAction: () => {} }]} />
        <SegmentedBar mode="each" aria-label="Opts" items={[{ value: 'y', label: 'Y', selected: true, onChange: () => {} }]} />
      </Along>,
    );
    expect(screen.getByRole('toolbar')).toHaveAttribute('data-shape', 'arc');
    expect(screen.getByRole('group')).toHaveAttribute('data-shape', 'arc');
    expect(screen.getByRole('group').querySelectorAll('[data-lit="on"]')).toHaveLength(1);
    expect(at(screen.getByRole('button', { name: 'X' })).x).toBeCloseTo(run.at(0.5).point.x);
  });

  test("a lit end segment runs under the rim's cap though the segments arrive after mount", () => {
    const realHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight')!;
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get(this: HTMLElement) { return this.hasAttribute('data-segment') ? 20 : 0; } });
    try {
      const bar = (items: typeof ITEMS) => (
        <Along shape={shape}>
          <SegmentedBar aria-label="Pick" items={items} value="a" onChange={() => {}} />
        </Along>
      );
      const litD = () => screen.getByRole('radiogroup').querySelector('[data-lit]')!.getAttribute('d');
      const fresh = render(bar(ITEMS));
      const want = litD();
      fresh.unmount();
      const late = render(bar([]));
      late.rerender(bar(ITEMS));
      expect(litD()).toBe(want);
    } finally {
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', realHeight);
    }
  });

  test('dims the lit stroke of a disabled selected segment, and of every segment in a disabled bar', () => {
    const items = ITEMS.map((item) => (item.value === 'b' ? { ...item, disabled: true } : item));
    const one = render(<Along shape={shape}><SegmentedBar aria-label="Pick" items={items} value="b" onChange={() => {}} /></Along>);
    expect(screen.getByRole('radiogroup').querySelector('[data-lit="on"]')).toHaveAttribute('data-disabled');
    one.unmount();
    const enabled = render(<Along shape={shape}><SegmentedBar aria-label="Pick" items={ITEMS} value="b" onChange={() => {}} /></Along>);
    expect(screen.getByRole('radiogroup').querySelector('[data-lit="on"]')).not.toHaveAttribute('data-disabled');
    enabled.unmount();
    render(<Along shape={shape}><SegmentedBar aria-label="Pick" disabled items={ITEMS} value="b" onChange={() => {}} /></Along>);
    expect(screen.getByRole('radiogroup').querySelector('[data-lit="on"]')).toHaveAttribute('data-disabled');
  });

  test('watches the element drawing its first segment when that segment is redrawn as a cell', async () => {
    const watched = new Set<Element>();
    const real = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      private mine = new Set<Element>();
      observe(el: Element) { this.mine.add(el); watched.add(el); }
      unobserve(el: Element) { this.mine.delete(el); watched.delete(el); }
      disconnect() { for (const el of this.mine) watched.delete(el); this.mine.clear(); }
    } as unknown as typeof ResizeObserver;
    try {
      const bar = (items: typeof ITEMS) => <Along shape={shape}><SegmentedBar aria-label="Pick" items={items} value="b" onChange={() => {}} /></Along>;
      const { rerender } = render(bar(ITEMS));
      const first = () => screen.getByRole('radiogroup').querySelector('[data-segment]')!;
      const button = first();
      expect(watched.has(button)).toBe(true);
      rerender(bar(ITEMS.map((item, i) => (i === 1 ? { ...item, after: <span>x</span> } : item))));
      // The swap is heard from the root's child list, a microtask after the commit.
      await act(async () => {});
      expect(first()).not.toBe(button);
      expect(watched.has(first())).toBe(true);
      expect(watched.has(button)).toBe(false);
    } finally {
      globalThis.ResizeObserver = real;
    }
  });

  test('outside an Along a bar keeps its straight well', () => {
    render(<SegmentedBar aria-label="Pick" items={ITEMS} value="b" onChange={() => {}} />);
    expect(screen.getByRole('radiogroup')).not.toHaveAttribute('data-shape');
    expect(screen.getByRole('radio', { checked: true }).className).toContain(seg.segmentSelected);
    expect(screen.getByRole('radio', { checked: true })).not.toHaveAttribute('data-segment');
  });

  describe('a row too long for its run', () => {
    const SIX = ['a', 'b', 'c', 'd', 'e', 'f'].map((v) => ({ value: v, label: v.toUpperCase() }));
    /** Drags from `el` along the top of the arc, and answers whether the row moved under it. */
    const scrolled = (el: Element): boolean => {
      // A cell, not its button, is what the row places.
      const first = () => screen.getByRole('button', { name: 'A' }).closest('[data-segment]')!;
      const before = at(first()).x;
      expect(before).not.toBeNaN();
      fireEvent.pointerDown(el, { pointerId: 1, button: 0, buttons: 1, clientX: 100, clientY: 20 });
      fireEvent.pointerMove(document, { pointerId: 1, buttons: 1, clientX: 60, clientY: 30 });
      fireEvent.pointerUp(document, { pointerId: 1, buttons: 0, clientX: 60, clientY: 30 });
      return at(first()).x !== before;
    };

    test('scrolls from a drag on a segment of a bar that does not sweep', () => {
      render(<Along shape={shape}><SegmentedBar mode="momentary" aria-label="Do" items={SIX} /></Along>);
      expect(screen.getByRole('toolbar')).toHaveAttribute('data-scrolls');
      expect(scrolled(screen.getByRole('button', { name: 'C' }))).toBe(true);
    });

    test('leaves a drag on a segment of a sweeping bar to the sweep', () => {
      render(<Along shape={shape}><SegmentedBar mode="multiple" sweep aria-label="Pick" items={SIX} value={[]} onChange={() => {}} /></Along>);
      expect(scrolled(screen.getByRole('button', { name: 'C' }))).toBe(false);
    });

    test('scrolls from a drag the sweep declines: a sweep function saying no, a disabled segment, a held bar', () => {
      const declined = render(<Along shape={shape}><SegmentedBar mode="multiple" sweep={() => false} aria-label="Pick" items={SIX} value={[]} onChange={() => {}} /></Along>);
      expect(scrolled(screen.getByRole('button', { name: 'C' }))).toBe(true);
      declined.unmount();
      const items = SIX.map((item, i) => (i === 2 ? { ...item, disabled: true } : item));
      const disabled = render(<Along shape={shape}><SegmentedBar mode="multiple" sweep aria-label="Pick" items={items} value={[]} onChange={() => {}} /></Along>);
      expect(scrolled(screen.getByRole('button', { name: 'C' }))).toBe(true);
      disabled.unmount();
      render(<Along shape={shape}><SegmentedBar mode="multiple" sweep disabled aria-label="Pick" items={SIX} value={[]} onChange={() => {}} /></Along>);
      expect(screen.getByRole('group')).not.toHaveAttribute('data-sweeps');
      expect(scrolled(screen.getByRole('button', { name: 'C' }))).toBe(true);
    });

    test("leaves a drag inside a segment's slot to the slot", () => {
      const items = SIX.map((item, i) => (i === 2 ? { ...item, after: <span data-testid="knob">knob</span> } : item));
      render(<Along shape={shape}><SegmentedBar mode="momentary" aria-label="Do" items={items} /></Along>);
      expect(scrolled(screen.getByTestId('knob'))).toBe(false);
    });
  });
});
