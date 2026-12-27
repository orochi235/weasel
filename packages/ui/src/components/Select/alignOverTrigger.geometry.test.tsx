import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { AlignOverTrigger, NO_NUDGE, type Nudge } from './alignOverTrigger';
import s from './Select.module.css';

// A trigger at (100, 500) and a list resting under it, its selected label `rowTop` px down and `rowLeft` px in.
const list = { rowTop: 20, rowLeft: 4 };
const SHOWN = 100;

function rectOf(el: Element): DOMRect {
  const id = (el as HTMLElement).dataset.testid;
  const top = 510 + list.rowTop - (document.querySelector('[role=listbox]')?.scrollTop ?? 0);
  if (id === 'trigger') return new DOMRect(100, 500, 50, 10);
  if (id === 'popover' || el.getAttribute('role') === 'listbox') return new DOMRect(100, 510, 60, SHOWN);
  if (el.classList.contains(s.value)) return new DOMRect(105, 502, 40, 6);
  if (el.classList.contains(s.optionLabel)) return new DOMRect(100 + list.rowLeft, top, 40, 6);
  if (id === 'row') return new DOMRect(100, top, 60, 6);
  return new DOMRect(0, 0, 0, 0);
}

let resized: () => void;
const viewport = Object.assign(new EventTarget(), { offsetTop: 0, height: 1000 });

beforeEach(() => {
  Object.assign(list, { rowTop: 20, rowLeft: 4 });
  Object.assign(viewport, { offsetTop: 0, height: 1000 });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf(this);
  });
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(SHOWN);
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(300);
  vi.stubGlobal('visualViewport', viewport);
  vi.stubGlobal('ResizeObserver', class {
    constructor(report: () => void) { resized = () => act(report); }
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Harness({ applied, onMeasure }: { applied: Nudge; onMeasure: (n: Nudge) => void }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={triggerRef} data-testid="trigger"><span className={s.value}>Nov</span></button>
      <div data-weasel-overlay="" data-testid="popover">
        <AlignOverTrigger triggerRef={triggerRef} pressRef={useRef(null)} applied={applied} onMeasure={onMeasure} />
        <div role="listbox">
          <div role="option" aria-selected data-selected="" data-testid="row"><span className={s.optionLabel}>Nov</span></div>
        </div>
      </div>
    </>
  );
}

// The label's middle sits 23 under the list's top, which goes to 28 above the trigger's foot.
const SETTLED = { offset: -28, crossOffset: 1 };

/** A list left where it is, settled or with its passes spent. */
function open(applied: Nudge) {
  const onMeasure = vi.fn();
  const { rerender } = render(<Harness applied={applied} onMeasure={onMeasure} />);
  const again = () => rerender(<Harness applied={applied} onMeasure={onMeasure} />);
  for (let i = 0; i < 6; i++) again();
  onMeasure.mockClear();
  return { onMeasure, again };
}

describe('AlignOverTrigger on an open list laid out anew under the same rows', () => {
  it('measures again once an icon moves the selected label, after its passes ran out', () => {
    const { onMeasure, again } = open(NO_NUDGE);
    again();
    expect(onMeasure).not.toHaveBeenCalled();
    list.rowLeft = 24;
    again();
    expect(onMeasure).toHaveBeenCalledWith({ offset: -28, crossOffset: -19 });
  });

  it('measures again once its rows grow, with nothing rendered', () => {
    const { onMeasure } = open(SETTLED);
    list.rowTop = 32;
    resized();
    expect(onMeasure).toHaveBeenCalledWith({ offset: -40, crossOffset: 1 });
  });

  it('brings the selected row back into view where growing rows pushed it out', () => {
    const { onMeasure } = open(SETTLED);
    list.rowTop = 200;
    resized();
    expect(document.querySelector('[role=listbox]')!.scrollTop).toBe(106);
    expect(onMeasure).toHaveBeenCalledWith({ offset: -102, crossOffset: 1 });
  });

  it('leaves the list where the user scrolled it', () => {
    const { onMeasure } = open(SETTLED);
    const box = document.querySelector('[role=listbox]')!;
    box.scrollTop = 10;
    list.rowTop = 32;
    resized();
    expect(box.scrollTop).toBe(10);
    expect(onMeasure).toHaveBeenCalledWith({ offset: -40, crossOffset: 1 });
  });

  it('measures again once the visual viewport pans', () => {
    const { onMeasure } = open(SETTLED);
    viewport.offsetTop = 480;
    act(() => { viewport.dispatchEvent(new Event('scroll')); });
    // The list's top stops 12 short of the viewport's, at 492: 18 above the trigger's foot.
    expect(onMeasure).toHaveBeenCalledWith({ offset: -18, crossOffset: 1 });
  });

  it('stops chasing a list that its own placement lays out anew each time', () => {
    const { onMeasure, again } = open(NO_NUDGE);
    for (let i = 0; i < 40; i++) {
      list.rowTop = i % 2 === 0 ? 40 : 20;
      again();
    }
    expect(onMeasure.mock.calls.length).toBeLessThanOrEqual(8);
  });
});
