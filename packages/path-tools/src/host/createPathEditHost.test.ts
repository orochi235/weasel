import { describe, expect, it, vi } from 'vitest';
import { createEmitter } from '@weasel-js/registry';
import { createPathEditHost, type PathEditModes } from './createPathEditHost';

/** A mode registry reduced to what the host drives. */
function createModeRegistry({ initial }: { initial: string }): PathEditModes {
  let id = initial;
  const changed = createEmitter();
  return {
    current: () => ({ id }),
    setMode(next) { if (next !== id) { id = next; changed.emit(); } },
    subscribe: changed.subscribe,
  };
}

describe('createPathEditHost', () => {
  it('starts on the path and anchors it is given, and tells subscribers of each change', () => {
    const host = createPathEditHost({ id: 'a', anchors: [0, 2] });
    const heard = vi.fn();
    host.subscribe(heard);
    expect(host.editingId()).toBe('a');
    expect([...host.selectedAnchors()]).toEqual([0, 2]);
    host.setSelectedAnchors(new Set([1]));
    host.setEditingId(null);
    expect(host.editingId()).toBeNull();
    expect([...host.selectedAnchors()]).toEqual([1]);
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('keeps its own copy of the anchors it is handed', () => {
    const host = createPathEditHost({ id: 'a' });
    const given = new Set([0]);
    host.setSelectedAnchors(given);
    given.add(1);
    expect([...host.selectedAnchors()]).toEqual([0]);
  });

  it('clears the anchor selection when another path opens, and keeps it when the same one reopens', () => {
    const host = createPathEditHost({ id: 'a', anchors: [2] });
    host.setEditingId(null);
    host.setEditingId('a');
    expect([...host.selectedAnchors()]).toEqual([2]);
    host.setEditingId('b');
    expect([...host.selectedAnchors()]).toEqual([]);
  });

  it('as a mode: opening a path enters path edit, and closing it leaves for the exit mode', () => {
    const modes = createModeRegistry({ initial: 'normal' });
    const host = createPathEditHost({ modes });
    const heard = vi.fn();
    host.subscribe(heard);
    host.setEditingId('a');
    expect(modes.current().id).toBe('path-edit');
    expect(host.editingId()).toBe('a');
    host.setEditingId(null);
    expect(modes.current().id).toBe('normal');
    // Once per change: the mode's switch says it, not the host again.
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('as a mode: a path counts as open only while the mode is, and comes back with it', () => {
    const modes = createModeRegistry({ initial: 'path-edit' });
    const host = createPathEditHost({ id: 'a', modes });
    const heard = vi.fn();
    host.subscribe(heard);
    modes.setMode('crop');
    expect(host.editingId()).toBeNull();
    expect(heard).toHaveBeenCalledTimes(1);
    host.setEditingId(null);
    expect(modes.current().id).toBe('crop');
    host.setEditingId('b');
    expect(modes.current().id).toBe('path-edit');
    expect(host.editingId()).toBe('b');
  });

  it('as a mode: keeps the open path when the registry refuses to switch', () => {
    const modes = createModeRegistry({ initial: 'path-edit' });
    const host = createPathEditHost({ id: 'a', modes, exitMode: 'unknown' });
    vi.spyOn(modes, 'setMode').mockImplementation(() => { throw new Error('no such mode'); });
    expect(() => host.setEditingId(null)).toThrow('no such mode');
    expect(host.editingId()).toBe('a');
    expect(() => host.setEditingId('b')).toThrow('no such mode');
    expect(host.editingId()).toBe('a');
  });

  it('names the open path from a mode target, and opens and closes through it', () => {
    const modes = createModeRegistry({ initial: 'normal' });
    let on: string | null = null;
    const target = {
      get: () => on,
      open: vi.fn((id: string) => { on = id; modes.setMode('path-edit'); }),
      close: vi.fn(() => { on = null; modes.setMode('normal'); }),
    };
    const setMode = vi.spyOn(modes, 'setMode');
    const host = createPathEditHost({ modes, target });
    host.setEditingId('a');
    expect(target.open).toHaveBeenCalledWith('a');
    expect(host.editingId()).toBe('a');
    host.setEditingId(null);
    expect(target.close).toHaveBeenCalledTimes(1);
    host.setEditingId(null);
    expect(target.close).toHaveBeenCalledTimes(1);
    // Only the target moved the registry.
    expect(setMode).toHaveBeenCalledTimes(2);
  });

  it('closes a target with no registry once, and not again once it has closed', () => {
    let on: string | null = null;
    const target = { get: () => on, open: (id: string) => { on = id; }, close: vi.fn(() => { on = null; }) };
    const host = createPathEditHost({ target });
    host.setEditingId('a');
    host.setEditingId(null);
    host.setEditingId(null);
    expect(target.close).toHaveBeenCalledTimes(1);
  });

  it('tells subscribers when a mode target moves the open path from one node to another', () => {
    const modes = createModeRegistry({ initial: 'normal' });
    let on: string | null = null;
    const target = {
      get: () => on,
      open: (id: string) => { on = id; modes.setMode('path-edit'); },
      close: () => { on = null; modes.setMode('normal'); },
    };
    const host = createPathEditHost({ modes, target });
    host.setEditingId('a');
    const heard = vi.fn();
    host.subscribe(heard);
    host.setEditingId('b');
    expect(host.editingId()).toBe('b');
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('tells subscribers once per mode switch when a target leaves and reenters the mode to move paths', () => {
    const modes = createModeRegistry({ initial: 'normal' });
    let on: string | null = null;
    const target = {
      get: () => on,
      open: (id: string) => {
        if (on !== null) { on = null; modes.setMode('normal'); }
        on = id;
        modes.setMode('path-edit');
      },
      close: () => { on = null; modes.setMode('normal'); },
    };
    const host = createPathEditHost({ modes, target });
    host.setEditingId('a');
    const heard = vi.fn();
    host.subscribe(heard);
    host.setEditingId('b');
    expect(host.editingId()).toBe('b');
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('names no path while the open one fails `editable`', () => {
    const host = createPathEditHost({ id: 'rect', editable: (id) => id !== 'rect' });
    expect(host.editingId()).toBeNull();
    host.setEditingId('curve');
    expect(host.editingId()).toBe('curve');
  });
  it('drops the anchor selection when the machine moves to another path without the host', () => {
    const modes = createModeRegistry({ initial: 'normal' });
    let on: string | null = null;
    const target = { get: () => on, open: (id: string) => { on = id; modes.setMode('path-edit'); }, close: () => { on = null; modes.setMode('normal'); } };
    const host = createPathEditHost({ modes, target });
    host.setEditingId('a');
    host.setSelectedAnchors(new Set([2]));
    // The machine switches on its own, as enterModeOn on it does.
    on = 'b';
    expect(host.editingId()).toBe('b');
    expect([...host.selectedAnchors()]).toEqual([]);
    host.setSelectedAnchors(new Set([1]));
    expect([...host.selectedAnchors()]).toEqual([1]);
  });

  it('keeps the selection and the open path when the target refuses to move', () => {
    const modes = createModeRegistry({ initial: 'normal' });
    let on: string | null = null;
    let strict = false;
    const target = {
      get: () => on,
      open: (id: string) => { if (strict) return; on = id; modes.setMode('path-edit'); },
      close: () => { on = null; modes.setMode('normal'); },
    };
    const host = createPathEditHost({ modes, target });
    host.setEditingId('a');
    host.setSelectedAnchors(new Set([2]));
    strict = true;
    host.setEditingId('b');
    expect(host.editingId()).toBe('a');
    expect([...host.selectedAnchors()]).toEqual([2]);
    // The selection still belongs to a: opening it again once allowed keeps it.
    strict = false;
    host.setEditingId('a');
    expect([...host.selectedAnchors()]).toEqual([2]);
  });

  it('reads no target outside the mode, constructing included', () => {
    const modes = createModeRegistry({ initial: 'normal' });
    const target = {
      get: () => { if (modes.current().id !== 'path-edit') throw new Error('read outside the mode'); return 'a'; },
      open: () => { modes.setMode('path-edit'); },
      close: () => { modes.setMode('normal'); },
    };
    const host = createPathEditHost({ modes, target, anchors: [1] });
    expect(host.editingId()).toBeNull();
    expect([...host.selectedAnchors()]).toEqual([1]);
  });
  it('takes no exit mode or starting id beside a target, which decides both', () => {
    const target = { get: () => null, open: () => {}, close: () => {} };
    // @ts-expect-error -- the target, not the host, decides where closing leaves the machine.
    createPathEditHost({ target, exitMode: 'inspect' });
    // @ts-expect-error -- the target holds the open path.
    createPathEditHost({ target, id: 'a' });
    expect(createPathEditHost({ target, exitMode: undefined }).editingId()).toBeNull();
  });
});
