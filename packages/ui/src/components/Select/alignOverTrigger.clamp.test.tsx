import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { useLayoutEffect, useRef } from 'react';
import { AlignOverTrigger, NO_NUDGE } from './alignOverTrigger';
import s from './Select.module.css';

// A trigger at the foot of an 800px viewport, its list's popover capped by React Aria to 38px of a 280px list.
function rectOf(el: Element): DOMRect {
  const id = (el as HTMLElement).dataset.testid;
  if (id === 'trigger') return new DOMRect(100, 770, 50, 10);
  if (id === 'popover' || id === 'list') return new DOMRect(100, 750, 60, 38);
  if (id === 'row') return new DOMRect(100, 750, 60, 20);
  if (el.classList.contains(s.value)) return new DOMRect(105, 772, 40, 6);
  if (el.classList.contains(s.optionLabel)) return new DOMRect(104, 757, 40, 6);
  return new DOMRect(0, 0, 0, 0);
}

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return rectOf(this);
  });
  vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { offsetTop: 0, height: 800 }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function Harness({ onMeasure }: { onMeasure: (n: typeof NO_NUDGE) => void }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pressRef = useRef(null);
  return (
    <>
      <button ref={triggerRef} data-testid="trigger"><span className={s.value}>Jan</span></button>
      <div data-weasel-overlay="" data-testid="popover">
        <Capped />
        <AlignOverTrigger triggerRef={triggerRef} pressRef={pressRef} applied={NO_NUDGE} onMeasure={onMeasure} />
        <div role="listbox" data-testid="list" className="list">
          <div role="option" aria-selected data-selected="" data-testid="row"><span className={s.optionLabel}>Jan</span></div>
        </div>
      </div>
    </>
  );
}

/** Shows 38px of a list whose 300px of rows its own 280px max-height holds, ahead of AlignOverTrigger's effect. */
function Capped() {
  useLayoutEffect(() => {
    const list = document.querySelector<HTMLElement>('[data-testid=list]')!;
    list.style.maxHeight = '280px';
    for (const [k, v] of [['clientHeight', 38], ['offsetHeight', 38], ['scrollHeight', 300]] as const)
      Object.defineProperty(list, k, { configurable: true, value: v });
  });
  return null;
}

describe('AlignOverTrigger on a list React Aria capped short of its height', () => {
  it('lifts the list until all 280px of it fit above the viewport edge', () => {
    const onMeasure = vi.fn();
    render(<Harness onMeasure={onMeasure} />);
    // 800 less the 12px edge less 280 puts the list's top at 508, 272 above the trigger's foot at 780.
    expect(onMeasure).toHaveBeenCalledWith({ offset: -272, crossOffset: 1 });
  });
});
