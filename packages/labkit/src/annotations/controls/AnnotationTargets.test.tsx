import { act, render, waitFor } from '@testing-library/react';
import { type RefObject, useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AnnotationTargets } from './AnnotationTargets';
import { createMarkStore } from '../records/store';
import type { AnnotationsCapability } from '../types';

type Fire = (target: Element, width: number, height: number) => void;

/** An observer that reports only when the test says the element resized. */
function stubObserver(): { fire: Fire; observed: Set<Element> } {
  const observed = new Set<Element>();
  let callback: ResizeObserverCallback = () => {};
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: ResizeObserverCallback) {
        callback = cb;
      }
      observe(el: Element) {
        observed.add(el);
      }
      unobserve(el: Element) {
        observed.delete(el);
      }
      disconnect() {
        observed.clear();
      }
    },
  );
  const fire: Fire = (target, width, height) =>
    callback(
      [{ target, contentRect: { width, height } } as ResizeObserverEntry],
      {} as ResizeObserver,
    );
  return { fire, observed };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AnnotationTargets', () => {
  it("asks for its targets again when a target's element resizes, and not when it reports the same size", () => {
    const { fire, observed } = stubObserver();
    const asked = vi.fn();
    const store = createMarkStore({ targets: () => [] });
    function Host() {
      const ref = useRef<HTMLDivElement | null>(null);
      const capability: AnnotationsCapability = {
        targets: () => {
          asked();
          return [{ id: 'box', ref, content: { width: 10, height: 10 } }];
        },
      };
      return (
        <>
          <div ref={ref} data-testid="box" />
          <AnnotationTargets
            capability={capability}
            state={null}
            config={null}
            trial={{ id: 't', view: null }}
            annotations={store}
            activeToolId={null}
          />
        </>
      );
    }
    const { getByTestId } = render(<Host />);
    const box = getByTestId('box');
    expect(observed.has(box)).toBe(true);
    const before = asked.mock.calls.length;

    act(() => fire(box, 300, 200));
    expect(asked.mock.calls.length).toBe(before + 1);
    act(() => fire(box, 300, 200));
    expect(asked.mock.calls.length).toBe(before + 1);
    act(() => fire(box, 320, 200));
    expect(asked.mock.calls.length).toBe(before + 2);
  });

  it('asks for its targets again when anything inside a target scrolls, and stops once it is gone', () => {
    stubObserver();
    const asked = vi.fn();
    const store = createMarkStore({ targets: () => [] });
    function Host() {
      const ref = useRef<HTMLDivElement | null>(null);
      const capability: AnnotationsCapability = {
        targets: () => {
          asked();
          return [{ id: 'box', ref, content: { width: 10, height: 10 } }];
        },
      };
      return (
        <>
          <div ref={ref} data-testid="box">
            <div data-testid="scroller" />
          </div>
          <AnnotationTargets
            capability={capability}
            state={null}
            config={null}
            trial={{ id: 't', view: null }}
            annotations={store}
            activeToolId={null}
          />
        </>
      );
    }
    const { getByTestId, unmount } = render(<Host />);
    const scroller = getByTestId('scroller');
    const before = asked.mock.calls.length;
    // `scroll` does not bubble, as in a browser.
    act(() => {
      scroller.dispatchEvent(new Event('scroll', { bubbles: false }));
    });
    expect(asked.mock.calls.length).toBe(before + 1);
    unmount();
    scroller.dispatchEvent(new Event('scroll', { bubbles: false }));
    expect(asked.mock.calls.length).toBe(before + 1);
  });

  it("asks for its targets again when a scroller inside a target's shadow root scrolls", () => {
    stubObserver();
    const asked = vi.fn();
    const store = createMarkStore({ targets: () => [] });
    const host = document.createElement('div');
    const shadow = host.attachShadow({ mode: 'open' });
    const scroller = document.createElement('div');
    shadow.append(scroller);
    function Host() {
      const ref = useRef<HTMLDivElement | null>(null);
      const capability: AnnotationsCapability = {
        targets: () => {
          asked();
          return [{ id: 'box', ref, content: { width: 10, height: 10 } }];
        },
      };
      return (
        <>
          <div
            ref={(el) => {
              ref.current = el;
              el?.append(host);
            }}
          />
          <AnnotationTargets
            capability={capability}
            state={null}
            config={null}
            trial={{ id: 't', view: null }}
            annotations={store}
            activeToolId={null}
          />
        </>
      );
    }
    render(<Host />);
    const before = asked.mock.calls.length;
    act(() => {
      scroller.dispatchEvent(new Event('scroll', { bubbles: false, composed: false }));
    });
    expect(asked.mock.calls.length).toBe(before + 1);
  });

  it('asks for its targets again when the body attaches a target element in a commit of its own', async () => {
    const { observed } = stubObserver();
    const asked = vi.fn();
    const store = createMarkStore({ targets: () => [] });
    let reveal: () => void = () => {};
    function Body({ paneRef }: { paneRef: RefObject<HTMLDivElement | null> }) {
      const [ready, setReady] = useState(false);
      reveal = () => setReady(true);
      return ready ? <div ref={paneRef} data-testid="pane" /> : <p>loading</p>;
    }
    function Host() {
      const ref = useRef<HTMLDivElement | null>(null);
      const capability: AnnotationsCapability = {
        targets: () => {
          asked();
          return [{ id: 'pane', ref, content: { width: 0, height: 0 } }];
        },
      };
      return (
        <>
          <Body paneRef={ref} />
          <AnnotationTargets
            capability={capability}
            state={null}
            config={null}
            trial={{ id: 't', view: null }}
            annotations={store}
            activeToolId={null}
          />
        </>
      );
    }
    const { findByTestId } = render(<Host />);
    const before = asked.mock.calls.length;
    act(() => reveal());
    const pane = await findByTestId('pane');
    await waitFor(() => expect(asked.mock.calls.length).toBeGreaterThan(before));
    expect(observed.has(pane)).toBe(true);
  });

  it('keeps hearing a shadow scroller two targets share after the inner one stops being declared', () => {
    stubObserver();
    const asked = vi.fn();
    const store = createMarkStore({ targets: () => [] });
    const host = document.createElement('div');
    const scroller = document.createElement('div');
    host.attachShadow({ mode: 'open' }).append(scroller);
    let dropInner: () => void = () => {};
    function Host() {
      const outer = useRef<HTMLDivElement | null>(null);
      const inner = useRef<HTMLDivElement | null>(null);
      const [both, setBoth] = useState(true);
      dropInner = () => setBoth(false);
      const capability: AnnotationsCapability = {
        targets: () => {
          asked();
          const content = { width: 10, height: 10 };
          return both
            ? [
                { id: 'outer', ref: outer, content },
                { id: 'inner', ref: inner, content },
              ]
            : [{ id: 'outer', ref: outer, content }];
        },
      };
      return (
        <>
          <div ref={outer}>
            <div
              ref={(el) => {
                inner.current = el;
                el?.append(host);
              }}
            />
          </div>
          <AnnotationTargets
            capability={capability}
            state={null}
            config={null}
            trial={{ id: 't', view: null }}
            annotations={store}
            activeToolId={null}
          />
        </>
      );
    }
    render(<Host />);
    act(() => dropInner());
    const before = asked.mock.calls.length;
    act(() => {
      scroller.dispatchEvent(new Event('scroll', { bubbles: false, composed: false }));
    });
    expect(asked.mock.calls.length).toBe(before + 1);
  });

  it('hears a scroller that mounts inside a new shadow root after its target attached', async () => {
    stubObserver();
    const asked = vi.fn();
    const store = createMarkStore({ targets: () => [] });
    function Host() {
      const ref = useRef<HTMLDivElement | null>(null);
      const capability: AnnotationsCapability = {
        targets: () => {
          asked();
          return [{ id: 'box', ref, content: { width: 10, height: 10 } }];
        },
      };
      return (
        <>
          <div ref={ref} data-testid="box" />
          <AnnotationTargets
            capability={capability}
            state={null}
            config={null}
            trial={{ id: 't', view: null }}
            annotations={store}
            activeToolId={null}
          />
        </>
      );
    }
    const { getByTestId } = render(<Host />);
    const host = document.createElement('div');
    const scroller = document.createElement('div');
    host.attachShadow({ mode: 'open' }).append(scroller);
    getByTestId('box').append(host);
    // The mutation observer reports on a microtask.
    await act(async () => {});
    const before = asked.mock.calls.length;
    act(() => {
      scroller.dispatchEvent(new Event('scroll', { bubbles: false, composed: false }));
    });
    expect(asked.mock.calls.length).toBe(before + 1);
  });

  it('asks again when a 0x0 target leaves on its own and when its replacement arrives', async () => {
    const { observed } = stubObserver();
    const asked = vi.fn();
    const store = createMarkStore({ targets: () => [] });
    let show: (n: number | null) => void = () => {};
    function Body({ paneRef }: { paneRef: RefObject<HTMLSpanElement | null> }) {
      const [which, setWhich] = useState<number | null>(1);
      show = setWhich;
      return which === null ? <p>hidden</p> : <span key={which} ref={paneRef} data-testid="pane" />;
    }
    function Host() {
      const ref = useRef<HTMLSpanElement | null>(null);
      const capability: AnnotationsCapability = {
        targets: () => {
          asked();
          return [{ id: 'pane', ref, content: { width: 0, height: 0 } }];
        },
      };
      return (
        <>
          <Body paneRef={ref} />
          <AnnotationTargets
            capability={capability}
            state={null}
            config={null}
            trial={{ id: 't', view: null }}
            annotations={store}
            activeToolId={null}
          />
        </>
      );
    }
    const { getByTestId, findByTestId } = render(<Host />);
    const first = getByTestId('pane');
    expect(observed.has(first)).toBe(true);
    let before = asked.mock.calls.length;
    act(() => show(null));
    await waitFor(() => expect(asked.mock.calls.length).toBeGreaterThan(before));
    expect(observed.has(first)).toBe(false);
    before = asked.mock.calls.length;
    act(() => show(2));
    const second = await findByTestId('pane');
    await waitFor(() => expect(asked.mock.calls.length).toBeGreaterThan(before));
    expect(second).not.toBe(first);
    expect(observed.has(second)).toBe(true);
  });

  it('tells its owner when a target resizes, so chrome reading the targets reads them again', () => {
    const { fire } = stubObserver();
    const changed = vi.fn();
    const store = createMarkStore({ targets: () => [] });
    function Host() {
      const ref = useRef<HTMLDivElement | null>(null);
      const capability: AnnotationsCapability = {
        targets: () => [{ id: 'box', ref, content: { width: 10, height: 10 } }],
      };
      return (
        <>
          <div ref={ref} data-testid="box" />
          <AnnotationTargets
            capability={capability}
            state={null}
            config={null}
            trial={{ id: 't', view: null }}
            annotations={store}
            activeToolId={null}
            onTargetsChange={changed}
          />
        </>
      );
    }
    const { getByTestId } = render(<Host />);
    act(() => fire(getByTestId('box'), 300, 200));
    expect(changed).toHaveBeenCalledTimes(1);
  });
});
