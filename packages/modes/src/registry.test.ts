import { describe, it, expect, expectTypeOf, vi } from 'vitest';
import { createModeRegistry, createActiveModeReader } from './registry';
import { DEFAULT_MODES, NORMAL, PATH_EDIT } from './presets/default';
import type { CapabilityPattern } from './capabilities';

describe('createModeRegistry', () => {
  it('exposes preset and registered capability patterns as read-only', () => {
    type Allows = readonly CapabilityPattern[] | { readonly except: readonly CapabilityPattern[] };
    expectTypeOf(PATH_EDIT.allows).toEqualTypeOf<Allows>();
    expectTypeOf<ReturnType<ReturnType<typeof createModeRegistry>['byId']>['allows']>()
      .toEqualTypeOf<Allows>();
  });

  it('starts in the initial mode', () => {
    const r = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    expect(r.current().id).toBe('normal');
  });

  it('throws when two modes share an id', () => {
    expect(() => createModeRegistry({ modes: [NORMAL, PATH_EDIT, { ...NORMAL }], initial: 'normal' }))
      .toThrow(/duplicate mode id "normal"/);
  });

  it('leaves a list it refuses unfrozen, so it can be corrected and tried again', () => {
    const second = { id: 'normal', kind: 'soft' as const, allows: ['anchors.edit'] as CapabilityPattern[], scoping: false };
    const modes = [{ ...NORMAL, allows: { except: ['text.edit'] as CapabilityPattern[] } }, second];
    expect(() => createModeRegistry({ modes, initial: 'normal' })).toThrow(/duplicate mode id/);
    expect(Object.isFrozen(modes[0])).toBe(false);
    second.id = 'edit';
    expect(createModeRegistry({ modes, initial: 'normal' }).byId('edit')).toBe(second);
    expect(() => createModeRegistry({ modes: [{ ...NORMAL }], initial: 'missing' })).toThrow(/not in modes list/);
  });

  it('freezes the patterns inside an `allows` that arrives frozen itself', () => {
    const except: CapabilityPattern[] = ['text.edit'];
    createModeRegistry({ modes: [{ ...NORMAL, allows: Object.freeze({ except }) }], initial: 'normal' });
    expect(() => except.push('anchors.edit')).toThrow(TypeError);
  });

  it('freezes each definition it registers, so its allowed tags cannot drift from a reader that cached them', () => {
    const mine = { id: 'mine', kind: 'soft' as const, allows: ['path.create'] as CapabilityPattern[], scoping: false };
    const r = createModeRegistry({ modes: [NORMAL, mine], initial: 'mine' });
    expect(r.byId('mine')).toBe(mine);
    expect(() => mine.allows.push('text.edit')).toThrow(TypeError);
  });

  it('lists every registered mode in order', () => {
    const r = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    expect(r.list().map((m) => m.id)).toEqual(DEFAULT_MODES.map((m) => m.id));
  });

  it('reflects the registered modes by id, versioned with the registry', () => {
    const r = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    expect(r.reflection.entries().map((e) => e.key)).toEqual(DEFAULT_MODES.map((m) => m.id));
    expect(r.reflection.get('path-edit')).toBe(PATH_EDIT);
    const listener = vi.fn();
    r.reflection.subscribe(listener);
    r.setMode('path-edit');
    expect(listener).toHaveBeenCalledTimes(1);
    expect(r.reflection.getVersion()).toBe(r.getVersion());
  });

  it('setMode swaps the active mode and bumps version', () => {
    const r = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    const v0 = r.getVersion();
    r.setMode('path-edit');
    expect(r.current().id).toBe('path-edit');
    expect(r.getVersion()).toBeGreaterThan(v0);
  });

  it('setMode notifies subscribers, deduplicates same-mode calls, and respects unsubscribe', () => {
    const r = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    const listener = vi.fn();
    const unsubscribe = r.subscribe(listener);

    r.setMode('path-edit');
    expect(listener).toHaveBeenCalledTimes(1);

    r.setMode('path-edit');  // same mode — should NOT notify
    expect(listener).toHaveBeenCalledTimes(1);

    r.setMode('text-edit');
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    r.setMode('normal');
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('setMode rejects unknown ids', () => {
    const r = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    expect(() => r.setMode('not-a-mode')).toThrow();
  });

  it('byId returns the mode definition', () => {
    const r = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    expect(r.byId('path-edit')).toBe(PATH_EDIT);
    expect(r.byId('normal')).toBe(NORMAL);
  });
});

describe('createActiveModeReader', () => {
  it("reads the active mode's id and its allowed tags plus the implicit ones", () => {
    const r = createModeRegistry({ modes: DEFAULT_MODES, initial: 'path-edit' });
    const active = createActiveModeReader(r)();
    expect(active.id).toBe('path-edit');
    expect(['anchors.edit', 'view.navigate'].map((t) => active.allowedCapabilities.has(t))).toEqual([true, true]);
    expect(active.allowedCapabilities.has('path.create')).toBe(false);
  });

  it('follows a mode switch', () => {
    const r = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    const get = createActiveModeReader(r);
    r.setMode('path-edit');
    expect(get().id).toBe('path-edit');
  });

  it('returns the same object until the mode changes', () => {
    const r = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
    const get = createActiveModeReader(r);
    const a = get();
    expect(get()).toBe(a);
    r.setMode('path-edit');
    expect(get()).not.toBe(a);
  });
});
