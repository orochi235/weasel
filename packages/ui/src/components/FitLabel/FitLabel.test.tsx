import { act, render } from '@testing-library/react';
import { useRef, type ReactNode, type RefObject } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FitLabel, FitScope, labelForms, useFitScope, type FitScopeValue } from './FitLabel';

describe('labelForms', () => {
  it('puts the name ahead of its shorter forms', () => {
    expect(labelForms('Tracking', ['Track', 'VA'])).toEqual(['Tracking', 'Track', 'VA']);
  });

  it('is the name alone without shorter forms', () => {
    expect(labelForms('Size')).toEqual(['Size']);
  });

  it('drops a missing name rather than offering it as a form', () => {
    expect(labelForms(undefined, ['B'])).toEqual(['B']);
  });
});

describe('FitLabel', () => {
  it('shows its first form outside any scope', () => {
    const { container } = render(<FitLabel forms={['Tracking', 'VA']} />);
    expect(container.textContent).toBe('Tracking');
  });
});

describe('useFitScope', () => {
  afterEach(() => vi.restoreAllMocks());

  function Row() {
    const ref = useRef<HTMLDivElement>(null);
    const scope = useFitScope(ref);
    return (
      <div ref={ref}>
        <FitScope value={scope}><FitLabel forms={['Tracking', 'VA']} /></FitScope>
      </div>
    );
  }

  it('tries the full forms again once a web font loads, as text set in a fallback font may have stepped too far', () => {
    let overflowing = true;
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => (overflowing ? 120 : 80));
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 100);
    const fonts = new EventTarget();
    Object.defineProperty(document, 'fonts', { value: fonts, configurable: true });
    try {
      const { container } = render(<Row />);
      expect(container.textContent).toBe('VA');
      overflowing = false;
      act(() => { fonts.dispatchEvent(new Event('loadingdone')); });
      expect(container.textContent).toBe('Tracking');
    } finally {
      delete (document as { fonts?: unknown }).fonts;
    }
  });

  it('retries full labels when the overflow predicate changes at the same size', () => {
    function CustomRoom({ overflows }: { overflows: (el: HTMLElement) => boolean }) {
      const ref = useRef<HTMLDivElement>(null);
      const scope = useFitScope(ref, { overflows });
      return <div ref={ref}><FitScope value={scope}><FitLabel forms={['Tracking', 'VA']} /></FitScope></div>;
    }
    const { container, rerender } = render(<CustomRoom overflows={(el) => el.textContent === 'Tracking'} />);
    expect(container.textContent).toBe('VA');
    rerender(<CustomRoom overflows={() => false} />);
    expect(container.textContent).toBe('Tracking');
  });

  it('retries the full form when a sibling stops crowding a spent room', async () => {
    const overflows = (el: HTMLElement) => !el.querySelector('[hidden]') && !el.hasAttribute('data-fit-spent');
    function Room({ hidden }: { hidden: boolean }) {
      const ref = useRef<HTMLDivElement>(null);
      const scope = useFitScope(ref, { overflows });
      return <div ref={ref} data-testid="room">
        <span hidden={hidden}>Icon</span>
        <FitScope value={scope}><FitLabel forms={['Tracking', 'VA']} /></FitScope>
      </div>;
    }
    const { getByTestId, getByText, rerender } = render(<Room hidden={false} />);
    expect(getByTestId('room')).toHaveAttribute('data-fit-spent');
    expect(getByText('VA')).toBeInTheDocument();
    await act(async () => { rerender(<Room hidden />); });
    expect(getByTestId('room')).not.toHaveAttribute('data-fit-spent');
    expect(getByText('Tracking')).toBeInTheDocument();
  });

  it('retries a hidden JSX form when its nested props change', () => {
    const overflows = (host: HTMLElement) => host.querySelector('[data-long="true"]') !== null;
    function Room({ long }: { long: boolean }) {
      const ref = useRef<HTMLDivElement>(null);
      const scope = useFitScope(ref, { overflows });
      return <div ref={ref}>
        <FitScope value={scope}>
          <FitLabel forms={[
            <span style={{ color: 'red' }} onClick={() => {}}><span data-long={long}>{long ? 'Tracking' : 'Track'}</span></span>,
            <span>VA</span>,
          ]} />
        </FitScope>
      </div>;
    }
    const { container, rerender } = render(<Room long />);
    expect(container.textContent).toBe('VA');
    rerender(<Room long />);
    expect(container.textContent).toBe('VA');
    rerender(<Room long={false} />);
    expect(container.textContent).toBe('Track');
  });

  it('clears its spent mark when its labels change to ones that fit', () => {
    let overflowing = true;
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => (overflowing ? 120 : 80));
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 100);
    function Swapped({ forms }: { forms: string[] }) {
      const ref = useRef<HTMLDivElement>(null);
      const scope = useFitScope(ref);
      return (
        <div ref={ref} data-testid="room">
          <FitScope value={scope}><FitLabel key={forms.join()} forms={forms} /></FitScope>
        </div>
      );
    }
    const { getByTestId, rerender } = render(<Swapped forms={['Tracking', 'VA']} />);
    expect(getByTestId('room')).toHaveAttribute('data-fit-spent');
    overflowing = false;
    rerender(<Swapped forms={['Size', 'S']} />);
    expect(getByTestId('room')).not.toHaveAttribute('data-fit-spent');
  });

  /** Each element as wide as its text at 10px a character, in a room 100px wide. */
  function textWide(): void {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return (this.textContent ?? '').length * 10;
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 100);
  }

  function Labeled({ forms }: { forms: string[] }) {
    const ref = useRef<HTMLDivElement>(null);
    const scope = useFitScope(ref);
    return <div ref={ref}><FitScope value={scope}><FitLabel forms={forms} /></FitScope></div>;
  }

  it('steps down when a label\'s text grows at the same number of forms', () => {
    textWide();
    const { container, rerender } = render(<Labeled forms={['Short', 'S']} />);
    expect(container.textContent).toBe('Short');
    rerender(<Labeled forms={['A label too long to fit', 'S']} />);
    expect(container.textContent).toBe('S');
  });

  it('tries the full form again when a label\'s text shrinks at the same number of forms', () => {
    textWide();
    const { container, rerender } = render(<Labeled forms={['A label too long to fit', 'S']} />);
    expect(container.textContent).toBe('S');
    rerender(<Labeled forms={['Short', 'S']} />);
    expect(container.textContent).toBe('Short');
  });

  it('says when it has no shorter form left', () => {
    textWide();
    let last: boolean | undefined;
    function Reporting({ forms }: { forms: string[] }) {
      const ref = useRef<HTMLDivElement>(null);
      const scope = useFitScope(ref);
      last = scope.last;
      return <div ref={ref}><FitScope value={scope}><FitLabel forms={forms} /></FitScope></div>;
    }
    const { rerender } = render(<Reporting forms={['Short', 'S']} />);
    expect(last).toBe(false);
    rerender(<Reporting forms={['A label too long to fit', 'A label still too long', 'S']} />);
    expect(last).toBe(true);
  });

  it('given moves, refits nothing for a label that remounts at the depth it had', () => {
    textWide();
    const steps: number[] = [];
    function Moving({ at, moves }: { at: number; moves?: () => boolean }) {
      const ref = useRef<HTMLDivElement>(null);
      const scope = useFitScope(ref, { moves });
      steps.push(scope.step);
      const label = <FitLabel forms={['A label too long to fit', 'Mid', 'S']} />;
      return <div ref={ref}><FitScope value={scope}>{at === 0 ? <i>{label}</i> : <b>{label}</b>}</FitScope></div>;
    }
    const moves = () => true;
    const { container, rerender } = render(<Moving at={0} moves={moves} />);
    expect(container.textContent).toBe('Mid');
    steps.length = 0;
    rerender(<Moving at={1} moves={moves} />);
    expect(container.querySelector('b')!.textContent).toBe('Mid');
    expect(steps).not.toContain(0);
    // Without it, the remounted label refits from the full forms.
    rerender(<Moving at={0} />);
    steps.length = 0;
    rerender(<Moving at={1} />);
    expect(steps).toContain(0);
  });

  it('measures its full forms only once an outer scope shows them too', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => 80);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 100);
    const outer = (step: number): FitScopeValue => ({ step, register: () => () => {} });
    const tree = (step: number) => <FitScope value={outer(step)}><Row /></FitScope>;
    const { container, rerender } = render(tree(1));
    const room = container.firstElementChild as HTMLElement;
    expect(room).toHaveAttribute('data-fit-room');
    expect(room.style.getPropertyValue('--fit-natural')).toBe('');
    rerender(tree(0));
    expect(room.style.getPropertyValue('--fit-natural')).not.toBe('');
  });

  it('marks a nested scope spent only while its labels show their last forms, whatever step the outer scope is at', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => 120);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => 100);
    const shownWhenSpent: string[] = [];
    const setAttribute = Element.prototype.setAttribute;
    vi.spyOn(Element.prototype, 'setAttribute').mockImplementation(function (this: Element, name: string, value: string) {
      if (name === 'data-fit-spent') shownWhenSpent.push(this.textContent ?? '');
      setAttribute.call(this, name, value);
    });
    function Nested() {
      const ref = useRef<HTMLDivElement>(null);
      const scope = useFitScope(ref);
      return <div ref={ref}><FitScope value={scope}><FitLabel forms={['Tracking', 'Track', 'VA']} /></FitScope></div>;
    }
    for (const step of [1, 2]) {
      shownWhenSpent.length = 0;
      const { container, unmount } = render(<FitScope value={{ step, register: () => () => {} }}><Nested /></FitScope>);
      expect(container.firstElementChild).toHaveAttribute('data-fit-spent');
      expect(shownWhenSpent).toEqual(['VA']);
      unmount();
    }
  });

  it('watches the new element when its ref moves to one, and leaves the old one unmarked', () => {
    const observed: Element[] = [];
    vi.stubGlobal('ResizeObserver', class {
      observe(el: Element) { observed.push(el); }
      disconnect() { observed.length = 0; }
    });
    try {
      function Keyed({ host }: { host: string }) {
        const ref = useRef<HTMLDivElement>(null);
        const scope = useFitScope(ref);
        return (
          <div key={host} ref={ref} data-testid={host}>
            <FitScope value={scope}><FitLabel forms={['Tracking', 'Track', 'VA']} /></FitScope>
          </div>
        );
      }
      const { getByTestId, rerender } = render(<Keyed host="a" />);
      const old = getByTestId('a');
      expect(observed).toEqual([old]);
      expect(old).toHaveAttribute('data-fit-room');
      rerender(<Keyed host="b" />);
      expect(observed).toEqual([getByTestId('b')]);
      expect(getByTestId('b')).toHaveAttribute('data-fit-room');
      expect(old).not.toHaveAttribute('data-fit-room');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('takes its marks off a host it does not own when it unmounts', () => {
    const host = document.body.appendChild(document.createElement('div'));
    vi.spyOn(host, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList);
    function Controller({ target, children }: { target: RefObject<HTMLElement | null>; children: ReactNode }) {
      return <FitScope value={useFitScope(target)}>{children}</FitScope>;
    }
    const { unmount } = render(<Controller target={{ current: host }}><FitLabel forms={['Tracking', 'VA']} /></Controller>);
    expect(host).toHaveAttribute('data-fit-room');
    expect(host.style.getPropertyValue('--fit-natural')).not.toBe('');
    unmount();
    expect(host).not.toHaveAttribute('data-fit-room');
    expect(host.style.getPropertyValue('--fit-natural')).toBe('');
    host.remove();
  });
});

it('refits changed hidden forms in a scope that ignores moves', () => {
  const overflows = (el: HTMLElement) => el.textContent === 'Fit to selection';
  const moves = () => true;
  function Room({ full }: { full: string }) {
    const ref = useRef<HTMLDivElement>(null);
    const fit = useFitScope(ref, { moves, overflows });
    return <div ref={ref}><FitScope value={fit}><FitLabel forms={[full, 'Fit']} /></FitScope></div>;
  }
  const { container, rerender } = render(<Room full="Fit to selection" />);
  expect(container.textContent).toBe('Fit');
  rerender(<Room full="Fit selection" />);
  expect(container.textContent).toBe('Fit selection');
});

it('refits when inline display changes inside a fixed room', async () => {
  const overflows = (el: HTMLElement) => el.querySelector('i')?.style.display !== 'none' && el.textContent === 'Tracking';
  function Room({ show }: { show: boolean }) {
    const ref = useRef<HTMLDivElement>(null);
    const fit = useFitScope(ref, { overflows });
    return <div ref={ref}><i style={{ display: show ? 'inline' : 'none' }} />
      <FitScope value={fit}><FitLabel forms={['Tracking', 'Track']} /></FitScope>
    </div>;
  }
  const { container, rerender } = render(<Room show={false} />);
  expect(container.textContent).toBe('Tracking');
  await act(async () => rerender(<Room show />));
  expect(container.textContent).toBe('Track');
  await act(async () => rerender(<Room show={false} />));
  expect(container.textContent).toBe('Tracking');
});
