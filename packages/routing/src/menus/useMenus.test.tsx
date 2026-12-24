import { describe, expect, it, vi } from 'vitest';
import { pref } from '@weasel-js/prefs-schema';
import { render } from '@testing-library/react';
import { ActionsProvider, useAction } from '../interactions/actions/ActionsProvider';
import { MenuHostContext, useMenuHost, useMenus } from './MenuHostContext';
import { createMenuHost, type MenuHost } from './menuHost';

const cut = { id: 'cut', label: 'Cut', invoker: { timing: 'immediate' as const, run: () => {} } };
const defs = [{ id: 'row', menu: pref.group('', { cut: pref.action('cut') }) }];

function Menus() {
  useMenus(defs);
  return null;
}

function Outer({ show, onHost }: { show: boolean; onHost: (host: MenuHost | null) => void }) {
  useAction(cut);
  onHost(useMenuHost());
  return show ? <Menus /> : null;
}

describe('useMenus', () => {
  it('registers defs on the host ActionsProvider created, for its lifetime', () => {
    let host: MenuHost | null = null;
    const onHost = (h: MenuHost | null): void => { host = h; };
    const { rerender } = render(<ActionsProvider><Outer show onHost={onHost} /></ActionsProvider>);
    expect(host!.open({ menu: 'row', client: { x: 0, y: 0 } })).toBe(true);
    rerender(<ActionsProvider><Outer show={false} onHost={onHost} /></ActionsProvider>);
    expect(host!.open({ menu: 'row', client: { x: 0, y: 0 } })).toBe(false);
  });

  describe('when the host throws', () => {
    const at = { client: { x: 0, y: 0 } };
    const menu = (id: string) => ({ id, menu: pref.group('', { cut: pref.action('cut') }) });
    const both = [menu('first'), menu('second')];
    function Both() {
      useMenus(both);
      return null;
    }
    const source = (values?: () => unknown) => createMenuHost({
      actions: () => [cut], depsFor: () => undefined, trigger: () => true, activeTool: () => null,
      ...(values ? { values, onChange: () => {} } : {}),
    });
    const quietly = (run: () => void) => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      try { run(); } finally { error.mockRestore(); }
    };

    it('leaves none of its menus declared when one cannot be', () => {
      const host = source();
      host.define(menu('second'));
      host.open({ menu: 'second', ...at });
      quietly(() => {
        expect(() => render(<MenuHostContext.Provider value={host}><Both /></MenuHostContext.Provider>)).toThrow(/has key "cut"/);
      });
      expect(host.hasDefinition!({ menu: 'first', ...at })).toBe(false);
    });

    it('releases the rest of its menus when one release throws', () => {
      let broken = false;
      const host = source(() => { if (broken) throw new Error('no value'); return false; });
      host.define({ id: 'first', menu: pref.group('', { on: pref.boolean('On', false) }) });
      const { unmount } = render(<MenuHostContext.Provider value={host}><Both /></MenuHostContext.Provider>);
      host.open({ menu: 'first', ...at });
      broken = true;
      quietly(() => { expect(unmount).toThrow('no value'); });
      expect(host.hasDefinition!({ menu: 'second', ...at })).toBe(false);
    });
  });
});
