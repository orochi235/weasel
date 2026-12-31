import { describe, expect, it, vi } from 'vitest';
import type { MenuHost, OpenMenu } from '@weasel-js/routing';
import type { MenuEntry } from '@weasel-js/menu';
import { createHud } from '../hud';
import type { HudKeyEvent, Widget } from '../widget';
import { attachMenuHost } from './attachMenuHost';
import { measureBy } from './menu.fixture';

/** A host that shows whatever entries it is handed. */
function fakeHost(): MenuHost & { show(entries: readonly MenuEntry[]): void } {
  let open: OpenMenu | null = null;
  let seq = 0;
  const subs = new Set<() => void>();
  const notify = () => { for (const f of [...subs]) f(); };
  return {
    define: () => () => {}, has: () => true, open: () => false,
    show(entries) { open = { seq: ++seq, entries, client: { x: 10, y: 10 }, source: 'keyboard' }; notify(); },
    close() { if (!open) return; open = null; notify(); },
    current: () => open,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
  };
}

const keydown = (key: string): HudKeyEvent => ({
  type: 'keydown', key, code: key, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false, repeat: false, native: null,
});

const focusable = (id: string): Widget => ({
  id, bounds: { x: 700, y: 0, width: 20, height: 20 }, hidden: false, focusable: true,
  draw: () => [], hitTest: () => false, onPointer: () => {}, dispose: () => {},
});

const opts = { toCanvas: (p: { x: number; y: number }) => p, canvasSize: () => ({ width: 800, height: 600 }), measure: measureBy(() => 40) };
const item = (key: string): MenuEntry => ({ kind: 'item', key, label: key, run: () => {} });

describe('attachMenuHost with a host that changes while a menu comes down', () => {
  it('shows only the menu a text row opens as it commits on being replaced', () => {
    const hud = createHud();
    const host = fakeHost();
    const detach = attachMenuHost(hud, host, opts);
    host.show([{ kind: 'text', key: 'name', label: 'Name', value: 'a', set: () => host.show([item('follow')]) }]);
    const first = hud.widgets()[0]!;
    first.onKey!(keydown('Enter'));
    first.onKey!(keydown('x'));
    host.show([item('replacement')]);
    expect(hud.widgets()).toHaveLength(1);
    const shown = hud.widgets()[0]!;
    expect(shown.id).toBe(`weasel-menu-${host.current()!.seq}`);
    expect(hud.focused).toBe(shown);
    shown.onKey!(keydown('Escape'));
    expect(host.current()).toBeNull();
    expect(hud.widgets()).toHaveLength(0);
    detach();
  });

  it('shows the menu that replaces one whose text row throws as it commits, or the one it opened first', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    const hud = createHud();
    const host = fakeHost();
    const detach = attachMenuHost(hud, host, opts);
    let reopen = false;
    const rejecting = (): MenuEntry => ({
      kind: 'text', key: 'name', label: 'Name', value: 'a',
      set: () => { if (reopen) host.show([item('follow')]); throw new Error('rejected'); },
    });
    for (reopen of [false, true]) {
      host.show([rejecting()]);
      hud.focused!.onKey!(keydown('Enter'));
      hud.focused!.onKey!(keydown('x'));
      host.show([item('replacement')]);
      expect(hud.widgets().map((w) => w.id)).toEqual([`weasel-menu-${host.current()!.seq}`]);
      expect(host.current()!.entries[0]!.key).toBe(reopen ? 'follow' : 'replacement');
      expect(hud.focused).toBe(hud.widgets()[0]);
    }
    detach();
    logged.mockRestore();
  });
});

describe('attachMenuHost giving focus back', () => {
  it.each(['close', 'detach'] as const)('leaves focus with a widget a listener focused as the menu came down (%s)', (how) => {
    const hud = createHud();
    const host = fakeHost();
    const a = focusable('a'), b = focusable('b');
    hud.add(a);
    hud.add(b);
    hud.focus(a);
    const detach = attachMenuHost(hud, host, opts);
    host.show([item('x')]);
    const menu = hud.focused;
    hud.subscribeFocus((f) => { if (f === null) hud.focus(b); });
    expect(menu).not.toBe(a);
    if (how === 'close') host.close(); else detach();
    expect(hud.focused).toBe(b);
    if (how === 'close') detach();
  });

  it('gives focus back to the widget that held it when a replacement menu took it', () => {
    const hud = createHud();
    const host = fakeHost();
    const a = focusable('a'), b = focusable('b');
    hud.add(a);
    hud.add(b);
    hud.focus(a);
    const detach = attachMenuHost(hud, host, opts);
    const naming = (set: () => void): MenuEntry[] => [{ kind: 'text', key: 'name', label: 'Name', value: 'a', set }];
    const editThenReplace = (set: () => void) => {
      host.show(naming(set));
      hud.focused!.onKey!(keydown('Enter'));
      hud.focused!.onKey!(keydown('x'));
      host.show([item('replacement')]);
      host.close();
    };
    editThenReplace(() => {});
    expect(hud.focused).toBe(a);
    editThenReplace(() => { hud.focus(b, { visible: true }); });
    expect(hud.focused).toBe(b);
    expect(hud.focusVisible).toBe(true);
    detach();
  });
});
