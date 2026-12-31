import { act, fireEvent, render } from '@testing-library/react';
import { type CSSProperties, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Corner } from 'windease';
import { useFloatingPlacement } from './useFloatingPlacement';

const watchedMoves = vi.hoisted(() => new Map<Element, () => void>());
vi.mock(import('@weasel-js/react'), async (original) => ({
  ...await original(),
  watchElementMove(el: Element, move: () => void) {
    watchedMoves.set(el, move);
    return () => { watchedMoves.delete(el); };
  },
}));

// What each observed element reports, keyed by a data attribute, since `observe()` reports synchronously inside the
// effect, before a test could name the element. `border` is the panel's border box in logical sizes.
interface Report { w: number; h: number; border?: { inline: number; block: number } }
const reports: Record<string, Report> = {};
interface Observed { cb: ResizeObserverCallback; targets: Map<Element, ResizeObserverBoxOptions> }
const observers = new Set<Observed>();
const realRO = globalThis.ResizeObserver;

function entryFor(target: Element): ResizeObserverEntry {
  const { w, h, border } = reports[target.getAttribute('data-box') ?? ''] ?? { w: 0, h: 0 };
  const contentRect = { width: w, height: h, x: 0, y: 0, top: 0, left: 0 };
  const borderBoxSize = border ? [{ inlineSize: border.inline, blockSize: border.block }] : undefined;
  return { target, contentRect, borderBoxSize } as unknown as ResizeObserverEntry;
}

beforeEach(() => {
  for (const key of Object.keys(reports)) delete reports[key];
  reports.host = { w: 400, h: 300 };
  reports.panel = { w: 100, h: 40 };
  globalThis.ResizeObserver = class {
    #self: Observed;
    constructor(cb: ResizeObserverCallback) {
      this.#self = { cb, targets: new Map() };
      observers.add(this.#self);
    }
    observe(target: Element, options?: ResizeObserverOptions) {
      this.#self.targets.set(target, options?.box ?? 'content-box');
      this.#self.cb([entryFor(target)], this as unknown as ResizeObserver);
    }
    unobserve() {}
    disconnect() {
      observers.delete(this.#self);
    }
  } as unknown as typeof ResizeObserver;
});

/** Reports `key`'s element as resized to every observer watching the box that changed. */
function resize(el: Element, key: string, report: Report, box: ResizeObserverBoxOptions) {
  reports[key] = report;
  for (const { cb, targets } of [...observers]) {
    if (targets.get(el) === box) act(() => cb([entryFor(el)], {} as ResizeObserver));
  }
}

afterEach(() => {
  globalThis.ResizeObserver = realRO;
  observers.clear();
});

const HOME = { x: 0, y: 0, anchor: 'top-left' } as const;

function Panel({ anchor = 'top-left', panelStyle }: { anchor?: Corner; panelStyle?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const { style } = useFloatingPlacement({ panelRef: ref, placement: { x: 0, y: 0, anchor }, onPlacementChange: () => {} });
  return <div data-box="panel" ref={ref} style={{ ...panelStyle, ...style }} />;
}

function Host({ which }: { which: 'panel' | 'fresh' | null }) {
  const ref = useRef<HTMLDivElement>(null);
  const { placed } = useFloatingPlacement({ panelRef: ref, placement: HOME, onPlacementChange: () => {} });
  return which && <div data-box={which} data-placed={placed ? 'true' : undefined} key={which} ref={ref} />;
}

function Offset() {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { style, startDrag } = useFloatingPlacement({ panelRef, containerRef, placement: HOME, onPlacementChange: () => {}, snapCorners: [] });
  return (
    <div data-block="" style={{ position: 'relative' }}>
      <div data-box="host" ref={containerRef}>
        <div data-box="panel" ref={panelRef} style={style} onPointerDown={startDrag} />
      </div>
    </div>
  );
}

function renderIn(ui: React.ReactElement) {
  const result = render(<div data-box="host">{ui}</div>);
  return { ...result, panel: result.container.querySelector('[data-box="panel"]') as HTMLElement };
}

describe('useFloatingPlacement measuring', () => {
  it('reads a vertical panel\'s logical border box as its physical width and height', () => {
    reports.panel = { w: 60, h: 140, border: { inline: 160, block: 80 } };
    const { panel } = renderIn(<Panel anchor="bottom-right" panelStyle={{ writingMode: 'vertical-rl' }} />);
    expect(panel.style.left).toBe('308px'); // 400 - 80 - 12
    expect(panel.style.top).toBe('128px'); // 300 - 160 - 12
  });

  it('moves a right-snapped panel whose border grows while its content box holds still', () => {
    const { panel } = renderIn(<Panel anchor="top-right" />);
    expect(panel.style.left).toBe('288px'); // 400 - 100 - 12
    resize(panel, 'panel', { w: 100, h: 40, border: { inline: 120, block: 40 } }, 'border-box');
    expect(panel.style.left).toBe('268px'); // 400 - 120 - 12
  });

  it('follows a container whose padding grows while its content box holds still', () => {
    const { container, panel } = renderIn(<Panel anchor="bottom-right" />);
    const host = container.querySelector('[data-box="host"]') as HTMLElement;
    host.style.padding = '10px';
    resize(host, 'host', { w: 400, h: 300 }, 'border-box');
    expect(panel.style.left).toBe('308px'); // 420 - 100 - 12
    expect(panel.style.top).toBe('268px'); // 320 - 40 - 12
  });

  it('withholds a replacement panel\'s place until the replacement is measured', () => {
    const { container, rerender } = render(<div data-box="host"><Host which="panel" /></div>);
    expect(container.querySelector('[data-box="panel"]')?.getAttribute('data-placed')).toBe('true');
    rerender(<div data-box="host"><Host which={null} /></div>);
    // `fresh` reports no size, as a panel does before its first layout.
    rerender(<div data-box="host"><Host which="fresh" /></div>);
    expect(container.querySelector('[data-box="fresh"]')?.getAttribute('data-placed')).toBeNull();
  });

  it('updates the panel when either reference box moves, including during a drag', () => {
    let hostX = 70;
    let blockX = 0;
    const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this.hasAttribute('data-block')) return new DOMRect(blockX, 0, 500, 400);
      if (this.getAttribute('data-box') === 'host') return new DOMRect(hostX, 0, 400, 300);
      return new DOMRect();
    });
    try {
      const { container } = render(<Offset />);
      const host = container.querySelector('[data-box="host"]')!;
      const block = container.querySelector('[data-block]')!;
      const panel = container.querySelector<HTMLElement>('[data-box="panel"]')!;
      expect(panel.style.left).toBe('82px');
      hostX += 50;
      act(() => watchedMoves.get(host)?.());
      expect(panel.style.left).toBe('132px');

      const press = { pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: 1 };
      fireEvent.pointerDown(panel, { ...press, clientX: 140, clientY: 25 });
      fireEvent.pointerMove(document, { ...press, clientX: 160, clientY: 25 });
      expect(panel.style.left).toBe('152px');
      blockX += 20;
      act(() => watchedMoves.get(block)?.());
      expect(panel.style.left).toBe('132px');
      fireEvent.pointerUp(document, { ...press, buttons: 0, clientX: 160, clientY: 25 });
    } finally {
      rect.mockRestore();
    }
  });

  it('places against an explicit container that sits inside the panel\'s offset parent, not at that parent\'s origin', () => {
    const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return this.getAttribute('data-box') === 'host' ? new DOMRect(100, 40, 400, 300) : new DOMRect();
    });
    try {
      const { container } = render(<Offset />);
      const panel = container.querySelector('[data-box="panel"]') as HTMLElement;
      expect(panel.style.left).toBe('112px');
      expect(panel.style.top).toBe('52px');
    } finally {
      rect.mockRestore();
    }
  });
});
