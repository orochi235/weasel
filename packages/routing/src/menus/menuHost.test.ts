import { describe, expect, it, vi } from 'vitest';
import type { MenuEntry, MenuItemEntry, MenuNumberEntry, MenuSubmenuEntry, MenuTextEntry } from '@weasel-js/menu';
import { pref, type PrefLeaf } from '@weasel-js/prefs-schema';
import { createMenuHost, type MenuHost } from './menuHost';
import type { Action } from '../interactions/actions/action';

const immediate = { timing: 'immediate' as const, run: () => {} };
const actions: Action[] = [{ id: 'cut', label: 'Cut', invoker: immediate }];

function host(activeTool: string | null = null) {
  return createMenuHost({
    actions: () => actions, depsFor: () => undefined, trigger: () => true, activeTool: () => activeTool,
  });
}

describe('createMenuHost', () => {
  it('opens the menu a hit picks, at the client point', () => {
    const h = host();
    h.define({ id: 'sel', when: { bodyTarget: 'selected-body' }, menu: pref.group('', { cut: pref.action('cut') }) });
    expect(h.open({ hit: { bodyTarget: 'selected-body' }, client: { x: 5, y: 6 } })).toBe(true);
    expect(h.current()).toMatchObject({ client: { x: 5, y: 6 }, source: 'pointer' });
    expect(h.current()!.entries).toHaveLength(1);
  });
  it('closes a menu opened from a hit once its definitions no longer answer that hit', () => {
    const h = host('pen');
    h.define({ id: 'm', menu: pref.group('', { cut: pref.action('cut') }) });
    const release = h.define({ id: 'm', when: { bodyTarget: 'selected-body' }, menu: pref.group('', { more: pref.action('cut') }) }, 'pen');
    expect(h.open({ hit: { bodyTarget: 'selected-body' }, client: { x: 0, y: 0 } })).toBe(true);
    release();
    expect(h.current()).toBeNull();
  });
  it('keeps the rect a menu was opened under', () => {
    const h = host();
    h.define({ id: 'm', menu: pref.group('', { cut: pref.action('cut') }) });
    h.open({ menu: 'm', client: { x: 1, y: 2 }, under: { x: 1, y: 2, width: 30, height: 10 } });
    expect(h.current()?.under).toEqual({ x: 1, y: 2, width: 30, height: 10 });
  });
  it('keeps the element a menu was raised on, whose window its client point is in', () => {
    const h = host();
    h.define({ id: 'm', menu: pref.group('', { cut: pref.action('cut') }) });
    const from = { tagName: 'DIV' } as unknown as Element;
    h.open({ menu: 'm', client: { x: 1, y: 2 }, from });
    expect(h.current()?.from).toBe(from);
    h.open({ menu: 'm', client: { x: 1, y: 2 } });
    expect(h.current()).not.toHaveProperty('from');
  });
  it('opens a menu by id', () => {
    const h = host();
    h.define({ id: 'row', menu: pref.group('', { cut: pref.action('cut') }) });
    expect(h.open({ menu: 'row', client: { x: 0, y: 0 } })).toBe(true);
  });
  it('opens nothing for no match or an empty resolution', () => {
    const h = host();
    h.define({ id: 'gone', when: { bodyTarget: 'empty' }, menu: pref.group('', { nope: pref.action('nope') }) });
    expect(h.open({ hit: { bodyTarget: 'selected-body' }, client: { x: 0, y: 0 } })).toBe(false);
    expect(h.open({ hit: { bodyTarget: 'empty' }, client: { x: 0, y: 0 } })).toBe(false);
    expect(h.current()).toBeNull();
  });
  it('replaces an open menu with a new seq', () => {
    const h = host();
    h.define({ id: 'row', menu: pref.group('', { cut: pref.action('cut') }) });
    h.open({ menu: 'row', client: { x: 0, y: 0 } });
    const first = h.current()!.seq;
    h.open({ menu: 'row', client: { x: 9, y: 9 } });
    expect(h.current()).toMatchObject({ client: { x: 9, y: 9 } });
    expect(h.current()!.seq).not.toBe(first);
  });
  it('notifies on open and close, and a define can be released', () => {
    const h = host();
    const fn = vi.fn();
    h.subscribe(fn);
    const release = h.define({ id: 'row', menu: pref.group('', { cut: pref.action('cut') }) });
    h.open({ menu: 'row', client: { x: 0, y: 0 } });
    h.close();
    expect(fn).toHaveBeenCalledTimes(2);
    release();
    expect(h.open({ menu: 'row', client: { x: 0, y: 0 } })).toBe(false);
  });
  it('a listener that throws stops neither the others nor the open', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const h = host();
    h.define({ id: 'row', menu: pref.group('', { cut: pref.action('cut') }) });
    h.subscribe(() => { throw new Error('boom'); });
    const after = vi.fn();
    h.subscribe(after);
    expect(h.open({ menu: 'row', client: { x: 0, y: 0 } })).toBe(true);
    expect(after).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
  it('a listener unsubscribed by an earlier one in the same notify is not called', () => {
    const h = host();
    h.define({ id: 'row', menu: pref.group('', { cut: pref.action('cut') }) });
    const later = vi.fn();
    let offLater = () => {};
    h.subscribe(() => offLater());
    offLater = h.subscribe(later);
    h.open({ menu: 'row', client: { x: 0, y: 0 } });
    expect(later).not.toHaveBeenCalled();
  });
  it('uses a tool-owned def while that tool is active', () => {
    const h = host('pen');
    h.define({ id: 'row', menu: pref.group('', { cut: pref.action('cut') }) }, 'pen');
    expect(h.open({ menu: 'row', client: { x: 0, y: 0 } })).toBe(true);
  });
  it('a failed open closes the open menu and notifies once', () => {
    const h = host();
    h.define({ id: 'row', menu: pref.group('', { cut: pref.action('cut') }) });
    h.open({ menu: 'row', client: { x: 0, y: 0 } });
    const fn = vi.fn();
    h.subscribe(fn);
    expect(h.open({ menu: 'missing', client: { x: 0, y: 0 } })).toBe(false);
    expect(h.current()).toBeNull();
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('close with nothing open does not notify', () => {
    const h = host();
    const fn = vi.fn();
    h.subscribe(fn);
    h.close();
    expect(fn).not.toHaveBeenCalled();
  });
  it('only uses a tool-owned def while that tool is active', () => {
    const h = host('select');
    h.define({ id: 'row', menu: pref.group('', { cut: pref.action('cut') }) }, 'pen');
    expect(h.open({ menu: 'row', client: { x: 0, y: 0 } })).toBe(false);
  });
  it('has() answers what open() would, without opening or notifying', () => {
    const h = host();
    const fn = vi.fn();
    h.subscribe(fn);
    h.define({ id: 'sel', when: { bodyTarget: 'selected-body' }, menu: pref.group('', { cut: pref.action('cut') }) });
    h.define({ id: 'gone', when: { bodyTarget: 'empty' }, menu: pref.group('', { nope: pref.action('nope') }) });
    expect(h.has({ hit: { bodyTarget: 'selected-body' }, client: { x: 0, y: 0 } })).toBe(true);
    expect(h.has({ hit: { bodyTarget: 'empty' }, client: { x: 0, y: 0 } })).toBe(false);
    expect(h.has({ menu: 'sel', client: { x: 0, y: 0 } })).toBe(true);
    expect(h.current()).toBeNull();
    expect(fn).not.toHaveBeenCalled();
  });

  it('closes the open menu when the def it came from is released', () => {
    const h = host();
    const release = h.define({ id: 'm', menu: pref.group('', { cut: pref.action('cut') }) });
    h.open({ menu: 'm', client: { x: 0, y: 0 } });
    const fn = vi.fn();
    h.subscribe(fn);
    release();
    expect(h.current()).toBeNull();
    expect(fn).toHaveBeenCalled();
  });
  it('redraws the open menu when a def of its id comes or goes, and leaves it for another id', () => {
    const h = host();
    h.define({ id: 'm', menu: pref.group('', { cut: pref.action('cut') }) });
    h.open({ menu: 'm', client: { x: 0, y: 0 } });
    const { seq } = h.current()!;
    const release = h.define({ id: 'm', menu: pref.group('', { again: pref.action('cut') }) });
    expect(h.current()).toMatchObject({ seq });
    expect(h.current()!.entries.filter((e) => e.kind !== 'separator')).toHaveLength(2);
    release();
    expect(h.current()!.entries).toHaveLength(1);
    const open = h.current();
    h.define({ id: 'other', menu: pref.group('', { cut: pref.action('cut') }) })();
    expect(h.current()).toBe(open);
  });
  it('declares nothing when the open menu cannot be redrawn with the new def', () => {
    const h = host();
    h.define({ id: 'm', menu: pref.group('', { cut: pref.action('cut') }) });
    h.open({ menu: 'm', client: { x: 0, y: 0 } });
    const open = h.current();
    expect(() => h.define({ id: 'm', menu: pref.group('', { cut: pref.action('cut') }) })).toThrow(/has key "cut"/);
    expect(h.current()).toBe(open);
    expect(h.open({ menu: 'm', client: { x: 0, y: 0 } })).toBe(true);
  });

  it('opens, redraws, and releases one menu while another has a key declared twice', () => {
    const h = host();
    const cut = () => pref.group('', { cut: pref.action('cut') });
    const at = { client: { x: 0, y: 0 } };
    h.define({ id: 'bad', when: { bodyTarget: 'empty' }, menu: cut() });
    h.define({ id: 'bad', menu: cut() });
    h.define({ id: 'm', when: { bodyTarget: 'selected-body' }, menu: cut() });
    expect(h.has({ menu: 'm', ...at })).toBe(true);
    expect(h.open({ hit: { bodyTarget: 'selected-body' }, ...at })).toBe(true);
    const release = h.define({ id: 'm', menu: pref.group('', { again: pref.action('cut') }) });
    expect(h.current()!.entries).toHaveLength(3);
    release();
    expect(h.current()!.entries).toHaveLength(1);
    expect(() => h.open({ menu: 'bad', ...at })).toThrow(/menu "bad" has key "cut"/);
    expect(() => h.open({ hit: { bodyTarget: 'empty' }, ...at })).toThrow(/menu "bad" has key "cut"/);
  });

  describe('a row whose resolver acts on the host', () => {
    const at = { client: { x: 0, y: 0 } };
    /** Menu `m` holds a switch, whose value's read runs `act` when armed; `n` is another menu. */
    const acting = (act: (h: MenuHost) => void, keep = true) => {
      let armed = false;
      const live = [...actions];
      const h: MenuHost = createMenuHost({
        actions: () => live, depsFor: () => undefined, trigger: () => true, activeTool: () => null, onChange: () => {},
        values: () => {
          if (armed) { armed = false; act(h); if (!keep) live.length = 0; }
          return false;
        },
      });
      const on = { ...pref.boolean('On', false), ...(keep ? {} : { showIf: { path: 'on', is: true } }) };
      h.define({ id: 'm', menu: pref.group('', { on, cut: pref.action('cut') }) });
      h.define({ id: 'n', menu: pref.group('', { cut: pref.action('cut') }) });
      return { h, arm: () => { armed = true; } };
    };
    const redraw = (h: MenuHost) => h.define({ id: 'm', menu: pref.group('', { more: pref.action('cut') }) });

    it('stays closed when a redraw closes it', () => {
      const { h, arm } = acting((host) => host.close());
      h.open({ menu: 'm', ...at });
      arm();
      redraw(h);
      expect(h.current()).toBeNull();
    });
    it.each([['with rows left', true], ['with none left', false]])('leaves the menu a redraw opens, %s', (_, keep) => {
      let opened: ReturnType<MenuHost['current']> = null;
      const { h, arm } = acting((host) => { host.open({ menu: 'n', ...at }); opened = host.current(); }, keep);
      h.open({ menu: 'm', ...at });
      arm();
      redraw(h);
      expect(opened).not.toBeNull();
      expect(h.current()).toBe(opened);
    });
    it('leaves the menu opened while another was opening', () => {
      let opened: ReturnType<MenuHost['current']> = null;
      const { h, arm } = acting((host) => { host.open({ menu: 'n', ...at }); opened = host.current(); });
      arm();
      expect(h.open({ menu: 'm', ...at })).toBe(false);
      expect(opened).not.toBeNull();
      expect(h.current()).toBe(opened);
    });
  });

  it('closes the open menu when a release cannot redraw it, and rethrows', () => {
    let broken = false;
    const h = createMenuHost({
      actions: () => actions, depsFor: () => undefined, trigger: () => true, activeTool: () => null, onChange: () => {},
      values: () => { if (broken) throw new Error('no value'); return false; },
    });
    h.define({ id: 'm', menu: pref.group('', { on: pref.boolean('On', false) }) });
    const release = h.define({ id: 'm', menu: pref.group('', { cut: pref.action('cut') }) });
    h.open({ menu: 'm', client: { x: 0, y: 0 } });
    broken = true;
    expect(release).toThrow('no value');
    expect(h.current()).toBeNull();
    broken = false;
    h.open({ menu: 'm', client: { x: 0, y: 0 } });
    expect(h.current()!.entries).toHaveLength(1);
  });

  describe('a write from a row of the open menu', () => {
    const PADS = { kind: 'map', name: 'Pads', description: '', default: {}, item: pref.number('Pad', 0) } as unknown as PrefLeaf;
    const rowsIn = (h: MenuHost): readonly MenuEntry[] => (h.current()!.entries[0] as MenuSubmenuEntry).entries;
    const row = <E extends MenuEntry>(h: MenuHost, label: string) => rowsIn(h).find((e) => e.kind !== 'separator' && e.label === label) as E;
    /** Adds an entry, edits it, and removes it, all in the one menu opened. */
    const roundTrip = (h: MenuHost, held: () => unknown) => {
      expect(h.open({ menu: 'm', client: { x: 0, y: 0 } })).toBe(true);
      const { seq } = h.current()!;
      row<MenuTextEntry>(h, 'Add Pad').set('top');
      expect(row<MenuNumberEntry>(h, 'top').value).toBe(0);
      row<MenuNumberEntry>(h, 'top').set(4);
      expect(held()).toEqual({ top: 4 });
      const [remove] = row<MenuSubmenuEntry>(h, 'Remove Pad').entries as [MenuItemEntry];
      remove.run();
      expect(held()).toEqual({});
      expect(row(h, 'top')).toBeUndefined();
      expect(h.current()!.seq).toBe(seq);
    };

    it('draws the menu again, so a map entry added can be edited and removed', () => {
      let pads: unknown = {};
      const h = createMenuHost({
        actions: () => [], depsFor: () => undefined, trigger: () => true, activeTool: () => null,
        values: () => pads, onChange: (_, v) => { pads = v; },
      });
      h.define({ id: 'm', menu: { name: '', children: { pads: PADS } } });
      roundTrip(h, () => pads);
    });

    it("draws an action's settings submenu again too", () => {
      let pads: unknown = {};
      const tune: Action = {
        id: 'tune', label: 'Tune', invoker: immediate,
        settings: { schema: { name: '', children: { pads: PADS } }, read: () => ({ values: { pads } }), params: (_, v) => ({ v }) },
      };
      const h = createMenuHost({
        actions: () => [tune], depsFor: () => ({}), activeTool: () => null,
        trigger: (_, params) => { pads = params!.v; return true; },
      });
      h.define({ id: 'm', menu: pref.group('', { tune: pref.action('tune') }) });
      const inner = (): MenuHost => ({ ...h, current: () => { const o = h.current(); return o && { ...o, entries: (o.entries[0] as MenuSubmenuEntry).entries }; } });
      roundTrip(inner(), () => pads);
    });

    it('leaves alone a menu closed or another opened since', () => {
      let on: unknown = false;
      const h = createMenuHost({
        actions: () => actions, depsFor: () => undefined, trigger: () => true, activeTool: () => null,
        values: () => on, onChange: (_, v) => { on = v; },
      });
      h.define({ id: 'm', menu: pref.group('', { on: pref.boolean('On', false) }) });
      h.define({ id: 'n', menu: pref.group('', { cut: pref.action('cut') }) });
      h.open({ menu: 'm', client: { x: 0, y: 0 } });
      const stale = h.current()!.entries[0] as MenuItemEntry;
      h.open({ menu: 'n', client: { x: 0, y: 0 } });
      const now = h.current();
      stale.run();
      expect(h.current()).toBe(now);
      h.close();
      stale.run();
      expect(h.current()).toBeNull();
    });
  });
});
