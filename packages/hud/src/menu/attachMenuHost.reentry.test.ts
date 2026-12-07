import { describe, expect, it } from 'vitest';
import type { MenuHost, OpenMenu } from '@weasel-js/core';
import type { MenuEntry } from '@weasel-js/menu';
import { createHud } from '../hud';
import type { HudKeyEvent, Widget } from '../widget';
import { attachMenuHost } from './attachMenuHost';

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

const opts = { toCanvas: (p: { x: number; y: number }) => p, canvasSize: () => ({ width: 800, height: 600 }), measure: () => 40 };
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
});
