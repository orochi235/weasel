import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useColorModePreference, useResolvedColorMode, type ColorModeStorage } from './react';

type Listener = (e: { matches: boolean }) => void;

/** A `(prefers-color-scheme: light)` query the test can flip. */
function fakeSystem(light: boolean) {
  const listeners = new Set<Listener>();
  const mq = {
    matches: light,
    addEventListener: (_: string, l: Listener) => listeners.add(l),
    removeEventListener: (_: string, l: Listener) => listeners.delete(l),
  };
  vi.stubGlobal('matchMedia', vi.fn(() => mq));
  return {
    listeners,
    set(next: boolean) {
      mq.matches = next;
      for (const l of [...listeners]) l({ matches: next });
    },
  };
}

/** The weasel-ui project's jsdom puts no `localStorage` on the global. */
function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
}

let storage: ReturnType<typeof memoryStorage>;
beforeEach(() => {
  storage = memoryStorage();
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => vi.unstubAllGlobals());

describe('useResolvedColorMode', () => {
  it('returns an explicit mode as given, without subscribing to the OS', () => {
    const sys = fakeSystem(true);
    const { result } = renderHook(() => useResolvedColorMode('dark'));
    expect(result.current).toBe('dark');
    expect(sys.listeners.size).toBe(0);
  });

  it("follows the OS live under 'auto'", () => {
    const sys = fakeSystem(true);
    const { result } = renderHook(() => useResolvedColorMode('auto'));
    expect(result.current).toBe('light');
    act(() => sys.set(false));
    expect(result.current).toBe('dark');
  });

  it("resolves 'auto' to dark where there is no matchMedia, the default the tokens paint at :root", () => {
    vi.stubGlobal('matchMedia', undefined);
    const { result } = renderHook(() => useResolvedColorMode('auto'));
    expect(result.current).toBe('dark');
  });

  it('drops the subscription once the preference goes explicit', () => {
    const sys = fakeSystem(false);
    const { rerender } = renderHook(({ p }) => useResolvedColorMode(p), {
      initialProps: { p: 'auto' as 'auto' | 'light' | 'dark' },
    });
    expect(sys.listeners.size).toBe(1);
    rerender({ p: 'light' });
    expect(sys.listeners.size).toBe(0);
  });
});

describe('useColorModePreference', () => {
  it("defaults to 'auto' and resolves it against the OS", () => {
    fakeSystem(false);
    const { result } = renderHook(() => useColorModePreference());
    expect(result.current.preference).toBe('auto');
    expect(result.current.mode).toBe('dark');
  });

  it('takes a different default', () => {
    fakeSystem(false);
    const { result } = renderHook(() => useColorModePreference({ defaultPreference: 'light' }));
    expect(result.current.preference).toBe('light');
    expect(result.current.mode).toBe('light');
  });

  it('switches between all three, including back to auto', () => {
    fakeSystem(true);
    const { result } = renderHook(() => useColorModePreference());
    act(() => result.current.setPreference('dark'));
    expect(result.current.mode).toBe('dark');
    act(() => result.current.setPreference('auto'));
    expect(result.current.preference).toBe('auto');
    expect(result.current.mode).toBe('light');
  });

  it('persists under storageKey and reads it back on the next mount', () => {
    fakeSystem(true);
    const first = renderHook(() => useColorModePreference({ storageKey: 'app-mode' }));
    act(() => first.result.current.setPreference('dark'));
    expect(storage.getItem('app-mode')).toBe('dark');
    first.unmount();
    const second = renderHook(() => useColorModePreference({ storageKey: 'app-mode' }));
    expect(second.result.current.preference).toBe('dark');
  });

  it('ignores a stored value that is not a preference', () => {
    fakeSystem(true);
    storage.setItem('app-mode', 'sepia');
    const { result } = renderHook(() => useColorModePreference({ storageKey: 'app-mode' }));
    expect(result.current.preference).toBe('auto');
  });

  it('still works when storage throws', () => {
    fakeSystem(true);
    const blocked = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
    const { result } = renderHook(() => useColorModePreference({ storageKey: 'app-mode' }));
    expect(result.current.preference).toBe('auto');
    act(() => result.current.setPreference('dark'));
    expect(result.current.mode).toBe('dark');
  });

  it('reads the new slot when storageKey changes', () => {
    fakeSystem(true);
    storage.setItem('doc-a', 'dark');
    storage.setItem('doc-b', 'light');
    const { result, rerender } = renderHook(({ k }) => useColorModePreference({ storageKey: k }), {
      initialProps: { k: 'doc-a' },
    });
    expect(result.current.preference).toBe('dark');
    rerender({ k: 'doc-b' });
    expect(result.current.preference).toBe('light');
  });

  it('reads the new store when storage changes under the same storageKey', () => {
    fakeSystem(true);
    const a = memoryStorage();
    const b = memoryStorage();
    a.setItem('k', 'light');
    b.setItem('k', 'dark');
    const { result, rerender } = renderHook(
      ({ s }) => useColorModePreference({ storageKey: 'k', storage: s }),
      { initialProps: { s: a } },
    );
    expect(result.current.preference).toBe('light');
    rerender({ s: b });
    expect(result.current.preference).toBe('dark');
  });

  it('reads a store switched back to after another wrote to it, though the store between held the same', () => {
    fakeSystem(true);
    const a = memoryStorage();
    const b = memoryStorage();
    a.setItem('k', 'dark');
    b.setItem('k', 'dark');
    const { result, rerender } = renderHook(
      ({ s }) => useColorModePreference({ storageKey: 'k', storage: s }),
      { initialProps: { s: a } },
    );
    rerender({ s: b });
    expect(result.current.preference).toBe('dark');
    a.setItem('k', 'light');
    rerender({ s: a });
    expect(result.current.preference).toBe('light');
  });

  it('keeps a choice the store refused when the caller rebuilds the adapter each render', () => {
    fakeSystem(true);
    storage.setItem('k', 'light');
    const { result, rerender } = renderHook(() =>
      useColorModePreference({
        storageKey: 'k',
        storage: {
          getItem: (k) => storage.getItem(k),
          setItem: () => {
            throw new Error('QuotaExceededError');
          },
        },
      }),
    );
    expect(result.current.preference).toBe('light');
    act(() => result.current.setPreference('dark'));
    rerender();
    expect(result.current.preference).toBe('dark');
  });

  it("takes a new store's saved choice that equals the default the old store's empty slot fell back to", () => {
    fakeSystem(true);
    const refusing = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
    const saved = memoryStorage();
    saved.setItem('k', 'auto');
    const { result, rerender } = renderHook(
      ({ s }: { s: ColorModeStorage }) => useColorModePreference({ storageKey: 'k', storage: s, defaultPreference: 'auto' }),
      { initialProps: { s: refusing as ColorModeStorage } },
    );
    act(() => result.current.setPreference('dark'));
    expect(result.current.preference).toBe('dark');
    rerender({ s: saved });
    expect(result.current.preference).toBe('auto');
  });

  it('keeps a refused choice when the default and an inline adapter over an empty slot change together', () => {
    fakeSystem(true);
    const { result, rerender } = renderHook(
      ({ d }: { d: 'light' | 'auto' }) =>
        useColorModePreference({ storageKey: 'k', defaultPreference: d, storage: { getItem: () => null, setItem: () => { throw new Error('blocked'); } } }),
      { initialProps: { d: 'light' as 'light' | 'auto' } },
    );
    expect(result.current.preference).toBe('light');
    act(() => result.current.setPreference('dark'));
    rerender({ d: 'auto' });
    expect(result.current.preference).toBe('dark');
  });

  it("leaves the current key's unremembered choice alone when a setter from an earlier key is called", () => {
    fakeSystem(true);
    const a = memoryStorage();
    const blocked = { getItem: (k: string) => a.getItem(k), setItem: (k: string, v: string) => { if (k === 'b') throw new Error('blocked'); a.setItem(k, v); } };
    const { result, rerender } = renderHook(({ k }) => useColorModePreference({ storageKey: k, storage: blocked }), { initialProps: { k: 'a' } });
    const setA = result.current.setPreference;
    rerender({ k: 'b' });
    act(() => result.current.setPreference('light'));
    expect(result.current.preference).toBe('light');
    act(() => setA('dark'));
    rerender({ k: 'b' });
    expect(result.current.preference).toBe('light');
    expect(a.getItem('a')).toBe('dark');
  });

  it('reads and writes a storage the caller supplies', () => {
    fakeSystem(true);
    const own = memoryStorage();
    own.setItem('k', 'light');
    const { result } = renderHook(() => useColorModePreference({ storageKey: 'k', storage: own }));
    expect(result.current.preference).toBe('light');
    act(() => result.current.setPreference('auto'));
    expect(own.getItem('k')).toBe('auto');
    expect(storage.getItem('k')).toBeNull();
  });
});
