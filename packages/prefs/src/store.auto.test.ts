import { createMemoryAdapter, createRecordCache } from '@weasel-js/storage';
import { describe, expect, it, vi } from 'vitest';
import { prefCanAuto } from './autoReset';
import type { PrefGroup } from '@weasel-js/prefs-schema';
import { openPrefsSync } from './open';
import { createPrefsStore } from './store';
import { autoRecord } from './stamp';
import { SCHEMA, make } from './store.auto.fixture';

describe('a prefs store honors auto', () => {
  it('pins an auto value of no paint as no paint', () => {
    const schema = { name: 'T', children: { fill: { kind: 'paint', name: 'Fill', description: '', default: { color: '#ff0000' }, auto: { on: true, value: null } } } } as unknown as PrefGroup;
    const store = createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.' }));
    store.setAuto('fill' as never, false);
    expect(store.isAuto('fill' as never)).toBe(false);
    expect(store.get('fill' as never)).toBeNull();
  });

  it('leaves an auto mark out of stored()', () => {
    const { store } = make();
    store.setAuto('view.size', true);
    store.set('name', 'kept');
    expect(store.stored()).toEqual({ name: 'kept' });
    expect(store.isSet('view.size')).toBe(true);
  });

  it('lets a leaf be auto only where its schema declares `auto`', () => {
    expect(prefCanAuto(SCHEMA.children.view.children.size)).toBe(true);
    expect(prefCanAuto(SCHEMA.children.name)).toBe(true);
    expect(prefCanAuto(SCHEMA.children.view.children.grid)).toBe(false);
  });

  it('starts a leaf auto only where it says `auto.on`, and reads only `auto.value` while auto', () => {
    const { store } = make();
    expect([...store.auto()]).toEqual(['view.gap']);
    expect(store.get('view.gap')).toBeUndefined();
    expect(store.get('view.size')).toBe(10);
    store.setAuto('view.size', true);
    expect(store.isAuto('view.size')).toBe(true);
    expect(store.get('view.size')).toBe(40);
  });

  it('pins a leaf at the value it reads when Auto turns off, and an edit pins it too', () => {
    const { store } = make();
    store.setAuto('view.size', true);
    store.setAuto('view.size', false);
    expect(store.isAuto('view.size')).toBe(false);
    expect(store.get('view.size')).toBe(40);
    store.set('view.gap', 7);
    expect(store.isAuto('view.gap')).toBe(false);
    expect(store.get('view.gap')).toBe(7);
  });

  it('pins a leaf that reads nothing while auto at its default when Auto turns off', () => {
    const { store } = make();
    store.setAuto('view.gap', false);
    expect(store.isAuto('view.gap')).toBe(false);
    expect(store.isSet('view.gap')).toBe(true);
    expect(store.get('view.gap')).toBe(4);
  });

  it('keeps a leaf that declares no `auto` pinned', () => {
    const { store } = make();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    store.setAuto('view.grid', true);
    expect(store.isAuto('view.grid')).toBe(false);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('repairs a stored auto mark for a leaf that does not opt in to nothing stored', () => {
    const backing = new Map<string, unknown>([['p.view.grid', autoRecord(0)]]);
    const { store } = make(backing);
    expect(store.isAuto('view.grid')).toBe(false);
    expect(store.isSet('view.grid')).toBe(false);
    expect(store.unset().has('view.grid')).toBe(true);
    expect(store.get('view.grid')).toBe(true);
    store.set('view.grid', false);
    expect(store.get('view.grid')).toBe(false);
  });

  it('keeps a leaf auto across a reopen, where its schema starts it pinned', async () => {
    const backing = new Map<string, unknown>();
    const { store } = make(backing);
    store.setAuto('name', true);
    await store.flush();
    const reopened = openPrefsSync(SCHEMA, { storage: createMemoryAdapter(backing), prefix: 'p.' });
    expect(reopened.isAuto('name')).toBe(true);
    expect(reopened.get('name')).toBeUndefined();
  });

  it('resets a leaf or a group back to what the schema says', () => {
    const { store } = make();
    store.set('view.gap', 9);
    store.setAuto('view.size', true);
    store.set('view.grid', false);
    store.reset('view.gap');
    expect(store.isAuto('view.gap')).toBe(true);
    store.reset('view');
    expect([...store.auto()]).toEqual(['view.gap']);
    expect(store.get('view.size')).toBe(10);
    expect(store.get('view.grid')).toBe(true);
  });

  it("takes the root's empty path as the whole schema", () => {
    const { store } = make();
    expect(store.isAtReset('')).toBe(true);
    store.set('view.grid', false);
    expect(store.isAtReset('')).toBe(false);
    store.reset('');
    expect(store.get('view.grid')).toBe(true);
    expect(store.isAtReset('')).toBe(true);
  });
});

describe('a split leaf that is auto', () => {
  const mode = { kind: 'enum', name: 'Mode', description: '', default: 'light', options: [{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }] } as const;
  const splitSchema = (auto: object, defaultScope?: object) => ({
    name: 'Test',
    children: { mode, ink: { kind: 'color', name: 'Ink', description: '', default: '#000000', scopes: [{ selector: 'mode' }], auto, ...(defaultScope ? { defaultScope } : {}) } },
  }) as unknown as PrefGroup;
  const open = (schema: PrefGroup) => createPrefsStore(schema, createRecordCache({ storage: createMemoryAdapter(), prefix: 'p.' }));
  const at = (option: string) => ({ at: { mode: option } });

  it('keeps the other options at the auto value when one option is written', () => {
    const store = open(splitSchema({ on: true, value: { $by: 'mode', $in: { dark: '#111111', light: '#eeeeee' } } }));
    store.set('ink', '#222222', at('dark'));
    expect(store.get('ink', at('dark'))).toBe('#222222');
    expect(store.get('ink', at('light'))).toBe('#eeeeee');
  });

  it('pins every option at what it read while auto', () => {
    const store = open(splitSchema({ on: true, value: '#888888' }, { $by: 'mode', $in: { light: '#000000', dark: '#ffffff' } }));
    store.setAuto('ink', false);
    expect(store.isAuto('ink')).toBe(false);
    expect(store.get('ink', at('light'))).toBe('#888888');
    expect(store.get('ink', at('dark'))).toBe('#888888');
  });
});
