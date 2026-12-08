import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { useLayoutEffect, useRef } from 'react';
import { I18nProvider } from 'react-aria';
import { AlignOverTrigger, BELOW, NO_NUDGE, type Nudge } from './alignOverTrigger';
import s from './Select.module.css';

type Box = { left: number; top: number; width: number; height: number };

// On the prototype, since the code under test reads some rects past an instance's own.
const rects = new Map<Element, Box>();
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const b = rects.get(this) ?? { left: 0, top: 0, width: 0, height: 0 };
    return new DOMRect(b.left, b.top, b.width, b.height);
  });
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(1000);
});
afterEach(() => {
  rects.clear();
  vi.restoreAllMocks();
});

function size(el: HTMLElement, width: number, height: number) {
  Object.defineProperty(el, 'offsetWidth', { configurable: true, value: width });
  Object.defineProperty(el, 'offsetHeight', { configurable: true, value: height });
}

/** A trigger at (100, 100) and its list resting under it, the list drawn at `scale`. */
function lay(root: HTMLElement, scale: number, listLeft = 100) {
  const q = (sel: string) => root.querySelector<HTMLElement>(sel)!;
  rects.set(q('[data-testid=trigger]'), { left: 100, top: 100, width: 50, height: 10 });
  rects.set(q(`.${s.value}`), { left: 105, top: 102, width: 40, height: 6 });
  rects.set(q('[data-testid=popover]'), { left: listLeft, top: 110, width: 60, height: 40 });
  rects.set(q(`.${s.optionLabel}`), { left: 104, top: 130, width: 40, height: 6 });
  size(q('[data-testid=popover]'), 60 / scale, 40 / scale);
}

function Harness({ selected, applied = NO_NUDGE, onMeasure, before, rtl, rows = [], chosen, off }: { selected: boolean; applied?: Nudge; onMeasure: (n: Nudge) => void; before?: () => void; rtl?: boolean; rows?: readonly string[]; chosen?: string; off?: boolean }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pressRef = useRef(null);
  return (
    <>
      <button ref={triggerRef} data-testid="trigger" dir={rtl ? 'rtl' : undefined} style={rtl ? { direction: 'rtl' } : undefined}><span className={s.value}>Green</span></button>
      <div data-weasel-overlay="" data-testid="popover">
        <Before run={before} />
        {!off && <AlignOverTrigger triggerRef={triggerRef} pressRef={pressRef} applied={applied} onMeasure={onMeasure} />}
        <div key={chosen} {...(selected ? { 'data-selected': '' } : {})}><span className={s.optionLabel}>Green</span></div>
        {rows.map((r) => <div key={r}>{r}</div>)}
      </div>
    </>
  );
}

/** Runs `run` in a layout effect ahead of AlignOverTrigger's, once the DOM exists. */
function Before({ run }: { run?: () => void }) {
  useLayoutEffect(() => run?.());
  return null;
}

describe('AlignOverTrigger', () => {
  it('states its nudge in the px of a list drawn at half size', () => {
    const onMeasure = vi.fn();
    render(<Harness selected onMeasure={onMeasure} before={() => lay(document.body, 0.5)} />);
    // In client px the row sits 28 below its place and 1 left of it; the list's own px are twice that.
    expect(onMeasure).toHaveBeenCalledWith({ offset: -56, crossOffset: 2 });
  });

  it("holds the list inside its overlay frame's part of the viewport", () => {
    const onMeasure = vi.fn();
    const frame = document.createElement('div');
    frame.dataset.weaselOverlayFrame = '';
    document.body.append(frame);
    rects.set(frame, { left: 0, top: 0, width: 400, height: 130 });
    render(<Harness selected onMeasure={onMeasure} before={() => lay(frame, 1)} />, { container: frame });
    // The row would sit 28 up, but the list's foot would then pass the frame's, less the 12px edge.
    expect(onMeasure).toHaveBeenCalledWith({ offset: -32, crossOffset: 1 });
    frame.remove();
  });

  it('holds the list inside the visual viewport, as React Aria does', () => {
    const onMeasure = vi.fn();
    vi.stubGlobal('visualViewport', Object.assign(new EventTarget(), { offsetTop: 0, height: 130 }));
    try {
      render(<Harness selected onMeasure={onMeasure} before={() => lay(document.body, 1)} />);
    } finally {
      vi.unstubAllGlobals();
    }
    // A keyboard leaves 130px of the 1000px layout viewport visible: the list's foot stops 12px short of it.
    expect(onMeasure).toHaveBeenCalledWith({ offset: -32, crossOffset: 1 });
  });

  it('measures a settled list again against a visual viewport resized while it is open', () => {
    const onMeasure = vi.fn();
    const viewport = Object.assign(new EventTarget(), { offsetTop: 0, height: 1000 });
    vi.stubGlobal('visualViewport', viewport);
    try {
      render(<Harness selected applied={{ offset: -28, crossOffset: 1 }} onMeasure={onMeasure} before={() => lay(document.body, 1)} />);
      expect(onMeasure).not.toHaveBeenCalled();
      // A keyboard opens, leaving 130px visible: the list's foot stops 12px short of it.
      viewport.height = 130;
      act(() => { viewport.dispatchEvent(new Event('resize')); });
    } finally {
      vi.unstubAllGlobals();
    }
    expect(onMeasure).toHaveBeenCalledWith({ offset: -32, crossOffset: 1 });
  });

  it('lines the selected row up with the value of a right-to-left trigger', () => {
    const onMeasure = vi.fn();
    render(
      <I18nProvider locale="ar">
        <Harness selected rtl onMeasure={onMeasure} before={() => lay(document.body, 1, 90)} />
      </I18nProvider>,
    );
    // React Aria rests the list's right edge on the trigger's, at 150; the label's right edge, 54 into the list,
    // belongs under the value's at 145, so the list's left goes to 91, one right of where it rests.
    expect(onMeasure).toHaveBeenCalledWith({ offset: -28, crossOffset: 1 });
    // The value sits on the right, and this left-to-right list sets its rows there from its end.
    expect(document.querySelector<HTMLElement>('[data-testid=popover]')!.dataset.align).toBe('end');
  });

  it("sets a right-to-left list's rows from its start under a right-to-left trigger", () => {
    const before = () => {
      lay(document.body, 1, 90);
      document.querySelector<HTMLElement>('[data-testid=popover]')!.style.direction = 'rtl';
    };
    render(
      <I18nProvider locale="ar">
        <Harness selected rtl onMeasure={vi.fn()} before={before} />
      </I18nProvider>,
    );
    expect(document.querySelector<HTMLElement>('[data-testid=popover]')!.dataset.align).toBe('start');
  });

  it('clears data-align when the list loses its selected row while open', () => {
    const onMeasure = vi.fn();
    const { getByTestId, rerender } = render(<Harness selected onMeasure={onMeasure} />);
    expect(getByTestId('popover').dataset.align).toBe('start');
    rerender(<Harness selected={false} onMeasure={onMeasure} />);
    expect(getByTestId('popover').dataset.align).toBeUndefined();
  });

  it('clears data-align when it unmounts from a popover that stays open', () => {
    const { getByTestId, rerender } = render(<Harness selected onMeasure={vi.fn()} />);
    expect(getByTestId('popover').dataset.align).toBe('start');
    rerender(<Harness selected off onMeasure={vi.fn()} />);
    expect(getByTestId('popover').dataset.align).toBeUndefined();
  });

  it('measures again once its rows change, after its passes ran out', () => {
    const onMeasure = vi.fn();
    const at = (rows: readonly string[]) => <Harness selected onMeasure={onMeasure} rows={rows} before={() => lay(document.body, 1)} />;
    const { rerender } = render(at([]));
    for (let i = 0; i < 6; i++) rerender(at([]));
    expect(onMeasure).toHaveBeenCalledTimes(4);
    rerender(at(['Teal']));
    expect(onMeasure).toHaveBeenCalledTimes(5);
  });

  it('measures again once another row is selected, after its passes ran out', () => {
    const onMeasure = vi.fn();
    const at = (chosen: string) => <Harness selected onMeasure={onMeasure} chosen={chosen} before={() => lay(document.body, 1)} />;
    const { rerender } = render(at('a'));
    for (let i = 0; i < 6; i++) rerender(at('a'));
    expect(onMeasure).toHaveBeenCalledTimes(4);
    rerender(at('b'));
    expect(onMeasure).toHaveBeenCalledTimes(5);
  });

  it('keeps its passes spent across renders that only remake the same rows', () => {
    const onMeasure = vi.fn();
    const at = () => <Harness selected onMeasure={onMeasure} rows={['Teal']} before={() => lay(document.body, 1)} />;
    const { rerender } = render(at());
    for (let i = 0; i < 10; i++) rerender(at());
    expect(onMeasure).toHaveBeenCalledTimes(4);
  });

  it('hangs a list that lost its selected row below the trigger, after its passes ran out', () => {
    const onMeasure = vi.fn();
    const { getByTestId, rerender } = render(<Harness selected onMeasure={onMeasure} before={() => lay(document.body, 1)} />);
    for (let i = 0; i < 6; i++) rerender(<Harness selected onMeasure={onMeasure} before={() => lay(document.body, 1)} />);
    rerender(<Harness selected={false} onMeasure={onMeasure} />);
    expect(onMeasure).toHaveBeenLastCalledWith(BELOW);
    expect(getByTestId('popover').dataset.align).toBeUndefined();
  });

  it('hangs a list that lost its selected row below the trigger from an over nudge with the same numbers', () => {
    const onMeasure = vi.fn();
    render(<Harness selected={false} applied={{ ...BELOW }} onMeasure={onMeasure} />);
    expect(onMeasure).toHaveBeenCalledWith(BELOW);
    expect(onMeasure.mock.calls.at(-1)![0]).toBe(BELOW);
  });

  it('matches the centers of the selected row and a centered value', () => {
    const onMeasure = vi.fn();
    const before = () => {
      lay(document.body, 1);
      const trigger = document.querySelector<HTMLElement>('[data-testid=trigger]')!;
      trigger.style.setProperty('--wzl-select-align', 'center');
      rects.set(document.querySelector(`.${s.optionLabel}`)!, { left: 104, top: 130, width: 20, height: 6 });
    };
    const { getByTestId } = render(<Harness selected onMeasure={onMeasure} before={before} />);
    // The value's center is at 125 and the label's 14 into the list, so the list's left goes to 111.
    expect(onMeasure).toHaveBeenCalledWith({ offset: -28, crossOffset: 11 });
    expect(getByTestId('popover').dataset.align).toBe('center');
  });
});
