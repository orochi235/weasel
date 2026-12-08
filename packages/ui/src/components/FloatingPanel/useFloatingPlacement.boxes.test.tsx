import { render } from '@testing-library/react';
import { type CSSProperties, useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Corner } from 'windease';
import { useFloatingPlacement } from './useFloatingPlacement';

// What each observed element reports, keyed by a data attribute, since `observe()` reports synchronously inside the
// effect, before a test could name the element. `border` is the panel's border box in logical sizes.
interface Report { w: number; h: number; border?: { inline: number; block: number } }
const reports: Record<string, Report> = {};
const observers = new Set<{ cb: ResizeObserverCallback; targets: Set<Element> }>();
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
    #self: { cb: ResizeObserverCallback; targets: Set<Element> };
    constructor(cb: ResizeObserverCallback) {
      this.#self = { cb, targets: new Set() };
      observers.add(this.#self);
    }
    observe(target: Element) {
      this.#self.targets.add(target);
      this.#self.cb([entryFor(target)], this as unknown as ResizeObserver);
    }
    unobserve() {}
    disconnect() {
      observers.delete(this.#self);
    }
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  globalThis.ResizeObserver = realRO;
  observers.clear();
});

function Panel({ anchor = 'top-left', panelStyle }: { anchor?: Corner; panelStyle?: CSSProperties }) {
  const ref = useRef<HTMLDivElement>(null);
  const { style } = useFloatingPlacement({ panelRef: ref, placement: { x: 0, y: 0, anchor }, onPlacementChange: () => {} });
  return <div data-box="panel" ref={ref} style={{ ...panelStyle, ...style }} />;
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
});
