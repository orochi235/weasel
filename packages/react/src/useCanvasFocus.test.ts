import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, render, renderHook } from '@testing-library/react';
import { createElement } from 'react';
import { useCanvasFocus } from './useCanvasFocus';

let hostFocus: ReturnType<typeof useCanvasFocus> | null = null;
function FocusHost() {
  hostFocus = useCanvasFocus();
  const child = createElement('button', { type: 'button' }, 'child');
  return createElement('div', { ...hostFocus.focusProps, 'data-testid': 'host' }, child);
}

describe('useCanvasFocus', () => {
  it('starts unfocused by default', () => {
    const { result } = renderHook(() => useCanvasFocus());
    expect(result.current.focused).toBe(false);
    expect(result.current.getFocused()).toBe(false);
  });

  it('honors `initial: true`', () => {
    const { result } = renderHook(() => useCanvasFocus({ initial: true }));
    expect(result.current.focused).toBe(true);
    expect(result.current.getFocused()).toBe(true);
  });

  it('focusProps.tabIndex defaults to 0', () => {
    const { result } = renderHook(() => useCanvasFocus());
    expect(result.current.focusProps.tabIndex).toBe(0);
  });

  it('focusProps.tabIndex can be customized', () => {
    const { result } = renderHook(() => useCanvasFocus({ tabIndex: -1 }));
    expect(result.current.focusProps.tabIndex).toBe(-1);
  });

  it('onFocus / onBlur drive the focused boolean', () => {
    const { result } = renderHook(() => useCanvasFocus());
    expect(result.current.focused).toBe(false);
    act(() => {
      result.current.focusProps.onFocus();
    });
    expect(result.current.focused).toBe(true);
    expect(result.current.getFocused()).toBe(true);

    act(() => {
      result.current.focusProps.onBlur();
    });
    expect(result.current.focused).toBe(false);
    expect(result.current.getFocused()).toBe(false);
  });

  it('setFocused programmatic toggle works', () => {
    const { result } = renderHook(() => useCanvasFocus());
    act(() => {
      result.current.setFocused(true);
    });
    expect(result.current.focused).toBe(true);
    act(() => {
      result.current.setFocused(false);
    });
    expect(result.current.focused).toBe(false);
  });

  it('getFocused() returns live state inside closures (no stale capture)', () => {
    const { result } = renderHook(() => useCanvasFocus());
    const getter = result.current.getFocused;
    expect(getter()).toBe(false);
    act(() => {
      result.current.focusProps.onFocus();
    });
    // Same getter reference, but reads new state.
    expect(getter()).toBe(true);
  });

  it('keeps focusProps identity across renders until tabIndex changes', () => {
    const { result, rerender } = renderHook(({ tabIndex }) => useCanvasFocus({ tabIndex }), {
      initialProps: { tabIndex: 0 },
    });
    const first = result.current.focusProps;
    rerender({ tabIndex: 0 });
    expect(result.current.focusProps).toBe(first);
    rerender({ tabIndex: -1 });
    expect(result.current.focusProps).not.toBe(first);
    expect(result.current.focusProps.tabIndex).toBe(-1);
  });

  it('stays unfocused while a child of the host holds focus', () => {
    const { getByRole, getByTestId } = render(createElement(FocusHost));
    act(() => getByRole('button').focus());
    expect(hostFocus!.focused).toBe(false);
    expect(hostFocus!.getFocused()).toBe(false);
    act(() => getByTestId('host').focus());
    expect(hostFocus!.getFocused()).toBe(true);
    act(() => getByRole('button').focus());
    expect(hostFocus!.getFocused()).toBe(false);
  });

  it('turns unfocused when the focused element is replaced by a new keyed one', async () => {
    let focus: ReturnType<typeof useCanvasFocus> | null = null;
    function Keyed({ id }: { id: number }) {
      focus = useCanvasFocus();
      return createElement('div', { ...focus.focusProps, key: id, 'data-testid': `host-${id}` });
    }
    const { getByTestId, rerender } = render(createElement(Keyed, { id: 1 }));
    act(() => getByTestId('host-1').focus());
    expect(focus!.getFocused()).toBe(true);
    await act(async () => {
      rerender(createElement(Keyed, { id: 2 }));
      await Promise.resolve();
    });
    expect(focus!.focused).toBe(false);
    expect(focus!.getFocused()).toBe(false);
  });
});

it.each(['reasserted', 'strict', 'shadow'] as const)('tracks removal of a focused host (%s)', async (mode) => {
  const container = document.body.appendChild(document.createElement('div'));
  const mount = mode === 'shadow' ? container.attachShadow({ mode: 'open' }).appendChild(document.createElement('div')) : container;
  let focus: ReturnType<typeof useCanvasFocus> | undefined;
  function Owner({ show }: { show: boolean }) {
    focus = useCanvasFocus();
    return show ? createElement('button', { ...focus.focusProps, autoFocus: true }) : null;
  }
  const tree = (show: boolean) => createElement(Owner, { show });
  const view = render(tree(true), { container: mount, reactStrictMode: mode === 'strict' });
  try {
    expect(focus?.getFocused()).toBe(true);
    if (mode === 'reasserted') act(() => focus?.setFocused(true));
    await act(async () => { view.rerender(tree(false)); });
    expect(focus?.getFocused()).toBe(false);
  } finally {
    view.unmount();
    container.remove();
  }
});

describe('a focus change the browser sends the host no event for', () => {
  const slowly = () => act(() => { vi.advanceTimersByTime(1000); });
  const activeIn = (root: Document | ShadowRoot, active: () => Element | null) =>
    Object.defineProperty(root, 'activeElement', { configurable: true, get: active });
  const focusedHost = () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const host = render(createElement(FocusHost)).getByTestId('host');
    act(() => host.focus());
    expect(hostFocus!.focused).toBe(true);
    return host;
  };
  afterEach(() => {
    vi.useRealTimers();
    delete (document as { activeElement?: Element }).activeElement;
  });

  it('turns unfocused when focus is taken from a host that stays mounted, as hiding it does', () => {
    focusedHost();
    activeIn(document, () => document.body);
    expect(hostFocus!.getFocused()).toBe(false);
    slowly();
    expect(hostFocus!.focused).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('follows focus into and out of a shadow root attached once it had focus', () => {
    const host = focusedHost();
    const root = host.attachShadow({ mode: 'open' });
    let inner: Element | null = root.appendChild(document.createElement('input'));
    activeIn(root, () => inner);
    expect(hostFocus!.getFocused()).toBe(false);
    slowly();
    expect(hostFocus!.focused).toBe(false);
    inner = null;
    act(() => { root.dispatchEvent(new FocusEvent('focusout', { relatedTarget: host })); });
    expect(hostFocus!.focused).toBe(true);
    expect(hostFocus!.getFocused()).toBe(true);
  });
});
