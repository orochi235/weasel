import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { useLayoutEffect, useRef } from 'react';
import { AlignOverTrigger, NO_NUDGE, type Nudge } from './alignOverTrigger';
import s from './Select.module.css';

// A 100px list whose selected row sits 200px down its content, below what it shows until it scrolls.
const LIST = { left: 100, top: 510, width: 60, height: 100 };
let list: HTMLElement | null = null;

function rectOf(el: Element): DOMRect {
  const id = (el as HTMLElement).dataset.testid;
  const rowTop = LIST.top + 200 - (list?.scrollTop ?? 0);
  if (id === 'trigger') return new DOMRect(100, 500, 50, 10);
  if (id === 'popover' || id === 'list') return new DOMRect(LIST.left, LIST.top, LIST.width, LIST.height);
  if (id === 'row') return new DOMRect(100, rowTop, 60, 20);
  if (el.classList.contains(s.value)) return new DOMRect(105, 502, 40, 6);
  if (el.classList.contains(s.optionLabel)) return new DOMRect(104, rowTop + 7, 40, 6);
  return new DOMRect(0, 0, 0, 0);
}

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf(this);
  });
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(1000);
});
afterEach(() => {
  list = null;
  vi.restoreAllMocks();
});

function Harness({ applied = NO_NUDGE, onMeasure }: { applied?: Nudge; onMeasure: (n: Nudge) => void }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pressRef = useRef(null);
  return (
    <>
      <button ref={triggerRef} data-testid="trigger"><span className={s.value}>Nov</span></button>
      <div data-weasel-overlay="" data-testid="popover">
        <Sized />
        <AlignOverTrigger triggerRef={triggerRef} pressRef={pressRef} applied={applied} onMeasure={onMeasure} />
        <div role="listbox" data-testid="list">
          <div role="option" aria-selected data-selected="" data-testid="row"><span className={s.optionLabel}>Nov</span></div>
        </div>
      </div>
    </>
  );
}

/** Gives the list its 100px of shown height, ahead of AlignOverTrigger's layout effect. */
function Sized() {
  useLayoutEffect(() => {
    list = document.querySelector<HTMLElement>('[data-testid=list]');
    if (list && !Object.hasOwn(list, 'clientHeight')) Object.defineProperty(list, 'clientHeight', { configurable: true, value: LIST.height });
  });
  return null;
}

describe('AlignOverTrigger on a list that scrolls to its selected row', () => {
  it('lands the row on the trigger where the list will show it, scrolled into view', () => {
    const onMeasure = vi.fn();
    render(<Harness onMeasure={onMeasure} />);
    // Scrolled the least that shows the row, 120px, its label's middle sits 90 below the list's top, which goes
    // to 95 above the trigger's foot so that middle meets the value's.
    expect(list!.scrollTop).toBe(120);
    expect(onMeasure).toHaveBeenCalledWith({ offset: -95, crossOffset: 1 });
  });

  it('leaves a settled list where the user scrolled it', () => {
    const onMeasure = vi.fn();
    const { rerender } = render(<Harness onMeasure={onMeasure} applied={{ offset: -95, crossOffset: 1 }} />);
    expect(list!.scrollTop).toBe(120);
    list!.scrollTop = 0;
    rerender(<Harness onMeasure={onMeasure} applied={{ offset: -95, crossOffset: 1 }} />);
    expect(list!.scrollTop).toBe(0);
  });

  it('leaves a settled popover where it is when a render follows the user scrolling its list', () => {
    const onMeasure = vi.fn();
    const settledAt = { offset: -95, crossOffset: 1 };
    const { rerender } = render(<Harness onMeasure={onMeasure} applied={settledAt} />);
    list!.scrollTop = 40;
    rerender(<Harness onMeasure={onMeasure} applied={settledAt} />);
    expect(onMeasure).not.toHaveBeenCalled();
  });
});
