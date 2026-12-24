import { describe, expect, it, vi } from 'vitest';
import type { MenuEntry, MenuNumberEntry, MenuSubmenuEntry } from '@weasel-js/menu';
import { pref, type PrefGroup } from '@weasel-js/prefs-schema';
import { resolveSchemaMenu, type MenuSources } from './resolveMenu';
import { ActionDisabledReason, type Action } from '../interactions/actions/action';

const FORM: PrefGroup = {
  name: 'Size',
  children: {
    box: {
      name: 'Box',
      as: 'section',
      children: {
        width: { kind: 'number', name: 'Width', description: '', default: 1, control: 'input' },
        mode: {
          kind: 'enum', name: 'Mode', description: '', default: 'a',
          options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }],
        },
      },
    },
  },
};

function resize(enabled: boolean, mixed: string[] = []): Action {
  return {
    id: 'resize',
    label: 'Resize',
    invoker: { timing: 'immediate', run: () => {} },
    enabled: () => (enabled ? true : ActionDisabledReason.NotApplicable),
    settings: {
      schema: FORM,
      read: () => ({ values: { box: { width: 7, mode: 'b' } }, mixed }),
      params: (path, value) => ({ field: path, value }),
    },
  };
}

function resolve(action: Action, trigger = vi.fn(() => true), at?: { x: number; y: number }): MenuEntry[] {
  const src: MenuSources = { actions: () => [action], depsFor: () => ({}), trigger };
  return resolveSchemaMenu({ name: '', children: { resize: pref.action('resize') } }, src, at);
}

const rows = (e: MenuEntry | undefined) => (e as MenuSubmenuEntry).entries.filter((r) => r.kind !== 'separator');

describe('resolveSchemaMenu: an action carrying settings', () => {
  it('is a submenu of its form, holding the values it reads', () => {
    const [entry] = resolve(resize(true));
    expect(entry).toMatchObject({ kind: 'submenu', label: 'Resize' });
    const [width, a, b] = rows(entry);
    expect(width).toMatchObject({ kind: 'number', label: 'Width', value: 7 });
    expect(a).toMatchObject({ label: 'A', checked: false });
    expect(b).toMatchObject({ label: 'B', checked: true });
  });

  it('triggers the action with the params a change makes', () => {
    const trigger = vi.fn(() => true);
    const [entry] = resolve(resize(true), trigger);
    (rows(entry)[0] as MenuNumberEntry).set(9);
    expect(trigger).toHaveBeenCalledWith('resize', { field: 'box.width', value: 9 });
  });

  it('triggers the action at the point the menu opened at, as a plain row does', () => {
    const trigger = vi.fn(() => true);
    const [entry] = resolve(resize(true), trigger, { x: 3, y: 4 });
    (rows(entry)[0] as MenuNumberEntry).set(9);
    expect(trigger).toHaveBeenCalledWith('resize', { world: { x: 3, y: 4 }, field: 'box.width', value: 9 });
  });

  it('shows a mixed field as holding nothing', () => {
    const [entry] = resolve(resize(true, ['box.width']));
    expect(rows(entry)[0]).toMatchObject({ value: undefined });
  });

  it('is a disabled, empty submenu while the action cannot run', () => {
    const [entry] = resolve(resize(false));
    expect(entry).toMatchObject({ kind: 'submenu', disabled: true, entries: [] });
  });

  it('says why it cannot run, and carries the description and grade', () => {
    const [entry] = resolve({ ...resize(false), description: 'Set the size', grade: 'warn' });
    expect(entry).toMatchObject({
      disabledReason: ActionDisabledReason.NotApplicable, description: 'Set the size', grade: 'warn',
    });
  });

  it('builds a second edit to a compound field on the first, while the submenu stays open', () => {
    const num = (name: string) => ({ kind: 'number' as const, name, description: '', default: 0, control: 'input' as const });
    const store: { pos: { x: number; y: number } } = { pos: { x: 0, y: 0 } };
    const action: Action = {
      id: 'move', label: 'Move', invoker: { timing: 'immediate', run: () => {} },
      settings: {
        schema: { name: '', children: { pos: { kind: 'object', name: 'Pos', description: '', default: { x: 0, y: 0 }, children: { x: num('X'), y: num('Y') } } } },
        read: () => ({ values: { pos: store.pos } }),
      },
    };
    const trigger = vi.fn((_id: string, params?: Record<string, unknown>) => {
      store.pos = params!.pos as typeof store.pos;
      return true;
    });
    const src: MenuSources = { actions: () => [action], depsFor: () => ({}), trigger };
    const [entry] = resolveSchemaMenu({ name: '', children: { move: pref.action('move') } }, src);
    const [x, y] = rows(rows(entry)[0]) as MenuNumberEntry[];
    x!.set(5);
    y!.set(7);
    expect(store.pos).toEqual({ x: 5, y: 7 });
  });

  it('opens an ongoing action with begin and commits it, one run per change', () => {
    const runs: string[] = [];
    const action: Action = { ...resize(true), invoker: { timing: 'ongoing', start: () => ({}) } };
    const trigger = vi.fn(() => true);
    const begin = vi.fn((id: string, params?: Record<string, unknown>) => {
      runs.push(`begin ${id} ${JSON.stringify(params)}`);
      return { gestureId: 'g', active: true, update: () => {}, end: (reason: 'commit' | 'cancel') => { runs.push(reason); } };
    });
    const src: MenuSources = { actions: () => [action], depsFor: () => ({}), trigger, begin };
    const [entry] = resolveSchemaMenu({ name: '', children: { resize: pref.action('resize') } }, src);
    (rows(entry)[0] as MenuNumberEntry).set(9);
    expect(runs).toEqual(['begin resize {"field":"box.width","value":9}', 'commit']);
    expect(trigger).not.toHaveBeenCalled();
  });
});

it('ends at an action drawn again inside its own settings', () => {
  const action = resize(true);
  action.settings!.schema = { name: 'Size', children: { again: pref.action('resize') } };
  const [entry] = resolve(action);
  expect(rows(entry)).toMatchObject([{ kind: 'submenu', disabled: true, entries: [] }]);
});
