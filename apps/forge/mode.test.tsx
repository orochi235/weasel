import { stubColorScheme } from '@weasel-js/react/testing/stubMatchMedia';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { followScheme, resolveMode, useResolvedMode } from './mode';

afterEach(() => vi.unstubAllGlobals());

describe('resolveMode', () => {
  it('keeps an explicit mode and resolves auto, or no mode, from the OS', () => {
    expect([
      resolveMode('light', 'dark'),
      resolveMode('dark', 'light'),
      resolveMode('auto', 'dark'),
      resolveMode('auto', 'light'),
      resolveMode(undefined, 'light'),
    ]).toEqual(['light', 'dark', 'dark', 'light', 'light']);
  });
});

describe('followScheme', () => {
  const target = (root: HTMLElement) => ({ root, scope: `#${root.id}`, style: () => {}, onDispose: () => {} });
  /** A target as forge makes one: `dispose` runs what was handed to its `onDispose`. */
  const createGlobalsTarget = (root: HTMLElement, scope: string) => {
    const undos: (() => void)[] = [];
    return { root, scope, style: () => {}, onDispose: (undo: () => void) => undos.push(undo), dispose: () => undos.forEach((u) => u()) };
  };

  it('applies with the resolved mode, and applies the last globals again when the OS scheme changes', () => {
    const flip = stubColorScheme('light');
    const apply = vi.fn();
    const root = document.createElement('div');
    document.body.append(root);
    const applyGlobals = followScheme(apply);
    flip('dark');
    expect(apply).not.toHaveBeenCalled();
    const t = target(root);
    applyGlobals({ mode: 'auto' }, t);
    expect(apply).toHaveBeenLastCalledWith({ mode: 'auto' }, t, 'dark');
    flip('light');
    expect(apply).toHaveBeenLastCalledWith({ mode: 'auto' }, t, 'light');
    expect(apply).toHaveBeenCalledTimes(2);
    root.remove();
  });

  it('follows the scheme for every target it has applied to, and forgets one that left the document', () => {
    const flip = stubColorScheme('light');
    const apply = vi.fn();
    const a = document.createElement('div');
    const b = document.createElement('div');
    document.body.append(a, b);
    const applyGlobals = followScheme(apply);
    const ta = target(a);
    const tb = target(b);
    applyGlobals({ mode: 'auto' }, ta);
    applyGlobals({ mode: 'light' }, tb);
    apply.mockClear();
    flip('dark');
    expect(apply.mock.calls).toEqual([
      [{ mode: 'auto' }, ta, 'dark'],
      [{ mode: 'light' }, tb, 'light'],
    ]);
    b.remove();
    apply.mockClear();
    flip('light');
    expect(apply.mock.calls).toEqual([[{ mode: 'auto' }, ta, 'light']]);
    a.remove();
  });

  it('forgets a target that left the document at the next apply, without waiting for the OS scheme to change', () => {
    const flip = stubColorScheme('light');
    const apply = vi.fn();
    const a = document.createElement('div');
    const b = document.createElement('div');
    document.body.append(a, b);
    const applyGlobals = followScheme(apply);
    const ta = target(a);
    applyGlobals({ mode: 'auto' }, ta);
    b.remove();
    applyGlobals({ mode: 'auto' }, target(b));
    a.remove();
    applyGlobals({ mode: 'auto' }, target(b));
    // A proxy for the held reference: a forgotten root put back is not followed again.
    document.body.append(a);
    apply.mockClear();
    flip('dark');
    expect(apply.mock.calls.map(([, t]) => t.root)).toEqual([]);
    a.remove();
  });

  it('holds an OS listener only while it follows a root, and releases it on dispose', () => {
    const flip = stubColorScheme('light');
    const apply = vi.fn();
    const root = document.createElement('div');
    document.body.append(root);
    const applyGlobals = followScheme(apply);
    expect(flip.listeners.size).toBe(0);
    applyGlobals({ mode: 'auto' }, target(root));
    expect(flip.listeners.size).toBe(1);
    applyGlobals.dispose();
    expect(flip.listeners.size).toBe(0);
    apply.mockClear();
    flip('dark');
    expect(apply).not.toHaveBeenCalled();
    root.remove();
  });

  it('lets go of the OS listener once every root it followed has left the document', () => {
    const flip = stubColorScheme('light');
    const root = document.createElement('div');
    document.body.append(root);
    followScheme(vi.fn())({ mode: 'auto' }, target(root));
    root.remove();
    flip('dark');
    expect(flip.listeners.size).toBe(0);
  });

  it('forgets a root, undoing its last apply and letting go of the OS listener, once forge disposes its target', () => {
    const flip = stubColorScheme('light');
    const undo = vi.fn();
    const apply = vi.fn(() => undo);
    const root = document.createElement('div');
    document.body.append(root);
    const applyGlobals = followScheme(apply);
    const t = createGlobalsTarget(root, '#r');
    applyGlobals({ mode: 'auto' }, t);
    applyGlobals({ mode: 'dark' }, t);
    expect(flip.listeners.size).toBe(1);
    t.dispose();
    expect(undo).toHaveBeenCalledTimes(1);
    expect(flip.listeners.size).toBe(0);
    apply.mockClear();
    flip('dark');
    expect(apply).not.toHaveBeenCalled();
    root.remove();
  });

  it.each([
    ['another host’s apply', (applyGlobals: ReturnType<typeof followScheme>, other: HTMLElement) => applyGlobals({ mode: 'auto' }, target(other))],
    ['an OS scheme change', (_: unknown, __: unknown, flip: ReturnType<typeof stubColorScheme>) => flip('dark')],
  ])('undoes a detached host’s last apply once, at %s, and not again when forge disposes its target', (_, prune) => {
    const flip = stubColorScheme('light');
    const undo = vi.fn();
    const root = document.createElement('div');
    const other = document.createElement('div');
    document.body.append(root, other);
    const applyGlobals = followScheme((_globals, { root: applied }) => (applied === root ? undo : undefined));
    const t = createGlobalsTarget(root, '#r');
    applyGlobals({ mode: 'auto' }, t);
    root.remove();
    expect(undo).not.toHaveBeenCalled();
    prune(applyGlobals, other, flip);
    expect(undo).toHaveBeenCalledTimes(1);
    t.dispose();
    expect(undo).toHaveBeenCalledTimes(1);
    other.remove();
  });

  it('leaves a host as it is on dispose, and still undoes its last apply once forge disposes its target', () => {
    const flip = stubColorScheme('light');
    const undo = vi.fn();
    const root = document.createElement('div');
    document.body.append(root);
    const applyGlobals = followScheme(() => undo);
    const t = createGlobalsTarget(root, '#r');
    applyGlobals({ mode: 'auto' }, t);
    applyGlobals.dispose();
    expect(undo).not.toHaveBeenCalled();
    applyGlobals({ mode: 'dark' }, t);
    expect(flip.listeners.size).toBe(0);
    t.dispose();
    t.dispose();
    expect(undo).toHaveBeenCalledTimes(1);
    root.remove();
  });

  it('keeps following a root whose disposed target another has replaced', () => {
    const flip = stubColorScheme('light');
    const root = document.createElement('div');
    document.body.append(root);
    const applyGlobals = followScheme(vi.fn());
    const first = createGlobalsTarget(root, '#r');
    applyGlobals({ mode: 'auto' }, first);
    applyGlobals({ mode: 'auto' }, createGlobalsTarget(root, '#r'));
    first.dispose();
    expect(flip.listeners.size).toBe(1);
    root.remove();
  });

  it('resolves auto to dark with no matchMedia, as the theme does', () => {
    vi.stubGlobal('matchMedia', undefined);
    const apply = vi.fn();
    const root = document.createElement('div');
    followScheme(apply)({ mode: 'auto' }, target(root));
    expect(apply).toHaveBeenLastCalledWith({ mode: 'auto' }, expect.anything(), 'dark');
  });
});

describe('useResolvedMode', () => {
  it('follows the OS scheme while the pick is auto', () => {
    const flip = stubColorScheme('dark');
    const { result, rerender, unmount } = renderHook(({ picked }) => useResolvedMode(picked), {
      initialProps: { picked: 'auto' as unknown },
    });
    expect(result.current).toBe('dark');
    act(() => flip('light'));
    expect(result.current).toBe('light');
    rerender({ picked: 'dark' });
    expect(result.current).toBe('dark');
    unmount();
    expect(flip.listeners.size).toBe(0);
  });
});
