import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FrameSetup } from '../frame/FrameController';
import { applyGlobalsTo, scopeOf, useHostConditions } from './hostConditions';

afterEach(() => {
  for (const el of Array.from(document.head.querySelectorAll('[data-fg-globals], [data-fg-overrides]'))) el.remove();
});

const styled = (css: string): FrameSetup => ({ applyGlobals: (_globals, target) => target.style(css) });
const globalsCss = () => Array.from(document.head.querySelectorAll('[data-fg-globals]'), (el) => el.textContent);

describe('useHostConditions', () => {
  it('applies a replaced setup’s globals and override scope, keeping the persisted overrides', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const overrides = { '--accent': 'red' };
    const globals = { mode: 'dark' };
    const { rerender } = renderHook((setup: FrameSetup) => useHostConditions(host, { hostId: 'h', globals, overrides, setup }), {
      initialProps: styled('a {}'),
    });
    expect(globalsCss()).toEqual(['a {}']);

    rerender({ ...styled('b {}'), cssVarsScope: '.inner' });
    expect(globalsCss()).toEqual(['b {}']);
    const rule = document.head.querySelector('[data-fg-overrides]')?.textContent ?? '';
    expect(rule).toContain('.inner');
    expect(rule).toContain('--accent');
    host.remove();
  });
});

describe('useHostConditions onStyled', () => {
  it('hears each write of the globals sheet: on a globals change, and on a later style call', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const kept: { style?: (css: string) => void } = {};
    const setup: FrameSetup = {
      applyGlobals: (globals, target) => {
        target.style(`a { color: ${String(globals.mode)} }`);
        kept.style = target.style;
      },
    };
    const onStyled = vi.fn();
    const { rerender, unmount } = renderHook(
      (globals: Record<string, unknown>) => useHostConditions(host, { hostId: 'h', globals, overrides: {}, setup, onStyled }),
      { initialProps: { mode: 'light' } },
    );
    expect(onStyled).toHaveBeenCalled();
    onStyled.mockClear();
    rerender({ mode: 'dark' });
    expect(onStyled).toHaveBeenCalled();
    onStyled.mockClear();
    kept.style!('a { color: blue }');
    expect(onStyled).toHaveBeenCalledTimes(1);
    unmount();
    host.remove();
  });
});

describe('scopeOf', () => {
  it('matches the host whose id holds quotes and backslashes, and nothing else', () => {
    const id = 'Designer\'s "Dark" \\ copy\n';
    const host = document.createElement('div');
    host.dataset.fgHost = id;
    const other = document.createElement('div');
    other.dataset.fgHost = 'Designer';
    document.body.append(host, other);
    expect(Array.from(document.querySelectorAll(scopeOf(id)))).toEqual([host]);
    host.remove();
    other.remove();
  });
});

describe('applyGlobalsTo', () => {
  it('takes back the CSS a setup styled before it threw', () => {
    const host = document.createElement('div');
    const setup: FrameSetup = {
      applyGlobals: (_globals, target) => {
        target.style('a {}');
        throw new Error('half a theme');
      },
    };
    expect(() => applyGlobalsTo(host, 'h', {}, setup)).toThrow('half a theme');
    expect(globalsCss()).toEqual([]);
  });

  it('runs what the setup handed its target to undo once the application is removed', () => {
    const host = document.createElement('div');
    const setup: FrameSetup = {
      applyGlobals: (_globals, target) => {
        target.root.dataset.mode = 'dark';
        target.onDispose(() => delete target.root.dataset.mode);
      },
    };
    const remove = applyGlobalsTo(host, 'h', {}, setup);
    expect(host.dataset.mode).toBe('dark');
    remove();
    expect(host.dataset.mode).toBeUndefined();
  });
});
