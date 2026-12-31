import { act, fireEvent, screen } from '@testing-library/react';
import {
  ActionDisabledReason,
  checkActive,
  checkEnabled,
  type ActionsRegistry,
} from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { formatShortcut, isApplePlatform, key } from '@weasel-js/gestures';
import type { MenuEntry, MenuItemEntry } from '@weasel-js/menu';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { LabContribution, LabHeaderItem } from '../chrome';
import { icon } from '../icons.gen';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from './Lab';
import { type LabContextValue, useLabContext } from './LabContext';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

const MOD = isApplePlatform() ? { metaKey: true } : { ctrlKey: true };
const make = (name: string) =>
  defineInstrument<Record<string, never>, Record<string, never>>({
    name,
    initialState: () => ({}),
    render: () => null,
  });
const Staged = make('Staged');
const Plain = make('Plain');
const Third = make('Third');

let registry: ActionsRegistry | null = null;
let lab: LabContextValue | null = null;
function Grab() {
  registry = useActionsRegistry() as ActionsRegistry;
  lab = useLabContext();
  return null;
}
const ids = () => registry?.list().map((a) => a.id) ?? [];
const trigger = (id: string) =>
  act(async () => {
    registry?.trigger(id);
  });

describe('a lab’s header commands', () => {
  it('registers lab.add.<name> per instrument, and running one adds that trial', async () => {
    await renderSettled(
      <Lab instruments={[Staged, Plain]} opening={['Staged']}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    expect(ids()).toEqual(expect.arrayContaining(['lab.add.Staged', 'lab.add.Plain']));
    const before = lab?.trials.length ?? 0;
    await trigger('lab.add.Plain');
    expect(lab?.trials.length).toBe(before + 1);
    expect(lab?.trials.at(-1)?.instrumentName).toBe('Plain');
  });

  it('labels the add command "Add trial" when the lab has one instrument', async () => {
    await renderSettled(
      <Lab instruments={[Staged]}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    expect(registry?.list().find((a) => a.id === 'lab.add.Staged')?.label).toBe('Add trial');
  });

  it('registers no add command with addTrial={false}', async () => {
    await renderSettled(
      <Lab instruments={[Staged, Plain]} opening={['Staged']} addTrial={false}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    expect(ids().filter((id) => id.startsWith('lab.add.'))).toEqual([]);
  });

  it('registers an add command for an instrument added after mount', async () => {
    const { rerender } = await renderSettled(
      <Lab instruments={[Staged, Plain]} opening={['Staged']}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    expect(ids()).not.toContain('lab.add.Third');
    await act(async () => {
      rerender(
        <Lab instruments={[Staged, Plain, Third]} opening={['Staged']}>
          <Grab />
        </Lab>,
      );
    });
    expect(ids()).toContain('lab.add.Third');
  });

  it('registers lab.mode.* and marks the current mode active', async () => {
    await renderSettled(
      <Lab instruments={[Staged]}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    await trigger('lab.mode.dark');
    expect(lab?.mode).toBe('dark');
    const find = (id: string) => registry?.list().find((a) => a.id === id);
    const dark = find('lab.mode.dark');
    const light = find('lab.mode.light');
    if (!dark || !light) throw new Error('mode commands missing');
    expect(checkActive(dark)).toBe(true);
    expect(checkActive(light)).toBe(false);
  });

  it("registers a header item contribution as lab.item.<id>, run with the lab's chrome context", async () => {
    const onActivate = vi.fn();
    const labChrome: LabContribution[] = [
      {
        id: 'x-hello',
        region: 'header',
        item: { icon: icon('ui:add'), label: 'Hello', onActivate },
      },
    ];
    await renderSettled(
      <Lab instruments={[Staged]} labChrome={labChrome}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    await trigger('lab.item.x-hello');
    expect(onActivate).toHaveBeenCalledTimes(1);
    expect(onActivate.mock.calls[0]?.[0]).toHaveProperty('addTrial');
  });

  it('runs a header item from its keys, and not while typing in a text field', async () => {
    const onActivate = vi.fn();
    const labChrome: LabContribution[] = [
      {
        id: 'x-key',
        region: 'header',
        item: {
          icon: icon('ui:add'),
          label: 'Key',
          onActivate,
          keys: { kind: 'key', key: 'j', mods: { mod: true } },
        },
      },
    ];
    const { container } = await renderSettled(
      <Lab instruments={[Staged]} labChrome={labChrome}>
        <input data-testid="field" />
      </Lab>,
      { wrapper: withIcons },
    );
    await act(async () => {
      fireEvent.keyDown(document.body, { key: 'j', ...MOD });
    });
    expect(onActivate).toHaveBeenCalledTimes(1);
    const field = container.querySelector('input');
    if (!field) throw new Error('no field');
    await act(async () => {
      field.focus();
      fireEvent.keyDown(field, { key: 'j', ...MOD });
    });
    expect(onActivate).toHaveBeenCalledTimes(1);
  });

  it('runs a header item from a held key', async () => {
    const onActivate = vi.fn();
    const labChrome: LabContribution[] = [
      {
        id: 'x-held',
        region: 'header',
        item: {
          icon: icon('ui:add'),
          label: 'Held',
          onActivate,
          keys: { kind: 'keyHeld', key: 'F8' },
        },
      },
    ];
    await renderSettled(<Lab instruments={[Staged]} labChrome={labChrome} />, {
      wrapper: withIcons,
    });
    await act(async () => {
      fireEvent.keyDown(document.body, { key: 'F8' });
      fireEvent.keyUp(document.body, { key: 'F8' });
    });
    expect(onActivate).toHaveBeenCalledTimes(1);
  });

  it('takes only key gestures as a header item’s keys, the ones the lab’s dispatcher hears', () => {
    const keysOf = (keys: LabHeaderItem['keys']) => keys;
    // @ts-expect-error -- the lab's dispatcher has no surface to hear a click on
    keysOf({ kind: 'click' });
    // @ts-expect-error -- nor a drag, in the `{ spec, opts }` form either
    keysOf({ spec: { kind: 'drag' }, opts: { id: 'x.drag' } });
    // @ts-expect-error -- nor a wheel in a list beside a key
    keysOf([{ kind: 'key', key: 'a' }, { kind: 'wheel' }]);
    expect(
      keysOf([
        { kind: 'key', key: 'a' },
        { spec: { kind: 'keyHeld', key: 'b' }, opts: { inFields: true } },
      ]),
    ).toHaveLength(2);
  });

  it('shows a header item’s key in its tooltip as its command binds it, a rebind included', async () => {
    const labChrome: LabContribution[] = [
      {
        id: 'x-key',
        region: 'header',
        item: {
          icon: icon('ui:add'),
          label: 'Key',
          onActivate: () => {},
          keys: { kind: 'key', key: 'j', mods: { mod: true } },
        },
      },
    ];
    await renderSettled(
      <Lab instruments={[Staged]} labChrome={labChrome}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    const tip = () => {
      fireEvent.keyDown(document.body, { key: 'Tab' });
      act(() => screen.getByRole('button', { name: 'Key' }).focus());
      return screen.getByRole('tooltip').textContent;
    };
    expect(tip()).toBe(`Key (${formatShortcut({ key: 'j', mod: true })})`);
    await act(async () => {
      registry?.overrideBindings({ 'lab.item.x-key@0': key('Mod+K') });
    });
    expect(tip()).toBe(`Key (${formatShortcut({ key: 'K', mod: true })})`);
  });

  it('registers nothing for a header menu, which has no single action', async () => {
    const labChrome: LabContribution[] = [
      { id: 'x-menu', region: 'header', item: { kind: 'menu', label: 'Menu', entries: [] } },
    ];
    await renderSettled(
      <Lab instruments={[Staged]} labChrome={labChrome}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    expect(ids().filter((id) => id.includes('x-menu'))).toEqual([]);
  });

  describe('a header menu’s rows, refused as the header refuses them', () => {
    const run = vi.fn();
    const row = (key: string, extra: Partial<MenuItemEntry> = {}): MenuItemEntry => ({
      kind: 'item',
      key,
      label: key,
      run,
      ...extra,
    });
    const menu = (
      entries: readonly MenuEntry[],
      extra: { disabled?: boolean; disabledReason?: string } = {},
    ): LabContribution[] => [
      { id: 'x-menu', region: 'header', item: { kind: 'menu', label: 'Menu', entries, ...extra } },
    ];
    const enabledOf = (id: string) => {
      const a = registry?.list().find((c) => c.id === id);
      if (!a) throw new Error(`no command ${id}`);
      return checkEnabled(a);
    };

    it('refuses every row of a disabled menu, with the menu’s reason, and keeps them listed', async () => {
      await renderSettled(
        <Lab
          instruments={[Staged]}
          labChrome={menu([row('a'), row('b', { disabledReason: 'own' })], {
            disabled: true,
            disabledReason: 'Busy',
          })}
        >
          <Grab />
        </Lab>,
        { wrapper: withIcons },
      );
      expect(enabledOf('lab.item.x-menu/a')).toEqual({ enabled: false, reason: 'Busy' });
      expect(enabledOf('lab.item.x-menu/b')).toEqual({ enabled: false, reason: 'Busy' });
      run.mockClear();
      await trigger('lab.item.x-menu/a');
      expect(run).not.toHaveBeenCalled();
    });

    it('refuses an enabled row of a disabled submenu, and leaves its siblings outside alone', async () => {
      const exportMenu: MenuEntry = {
        kind: 'submenu',
        key: 'export',
        label: 'Export',
        disabled: true,
        disabledReason: 'Exporting',
        entries: [row('png')],
      };
      await renderSettled(
        <Lab instruments={[Staged]} labChrome={menu([exportMenu, row('other')])}>
          <Grab />
        </Lab>,
        { wrapper: withIcons },
      );
      expect(enabledOf('lab.item.x-menu/export/png')).toEqual({
        enabled: false,
        reason: 'Exporting',
      });
      expect(enabledOf('lab.item.x-menu/other')).toEqual({ enabled: true });
    });

    it('gives a row nested in a disabled submenu the outermost disabled one’s reason', async () => {
      const inner: MenuEntry = {
        kind: 'submenu',
        key: 'inner',
        label: 'Inner',
        disabled: true,
        disabledReason: 'inner',
        entries: [row('leaf', { disabled: true, disabledReason: 'leaf' })],
      };
      const outer: MenuEntry = {
        kind: 'submenu',
        key: 'outer',
        label: 'Outer',
        disabled: true,
        entries: [inner, row('plain')],
      };
      await renderSettled(
        <Lab instruments={[Staged]} labChrome={menu([outer])}>
          <Grab />
        </Lab>,
        { wrapper: withIcons },
      );
      // The outer submenu gives no reason, so the fallback stands for it rather than an inner one's.
      expect(enabledOf('lab.item.x-menu/outer/inner/leaf')).toEqual({
        enabled: false,
        reason: ActionDisabledReason.NotApplicable,
      });
      expect(enabledOf('lab.item.x-menu/outer/plain')).toEqual({
        enabled: false,
        reason: ActionDisabledReason.NotApplicable,
      });
    });

    it('runs a flat row keyed export/png and row png of submenu export apart', async () => {
      const flat = vi.fn();
      const nested = vi.fn();
      const entries: MenuEntry[] = [
        row('export/png', { run: flat }),
        { kind: 'submenu', key: 'export', label: 'Export', entries: [row('png', { run: nested })] },
      ];
      await renderSettled(
        <Lab instruments={[Staged]} labChrome={menu(entries)}>
          <Grab />
        </Lab>,
        { wrapper: withIcons },
      );
      const rows = ids().filter((id) => id.startsWith('lab.item.x-menu/'));
      expect(new Set(rows).size).toBe(2);
      for (const id of rows) await trigger(id);
      expect(flat).toHaveBeenCalledTimes(1);
      expect(nested).toHaveBeenCalledTimes(1);
    });

    it('refuses the rows of a menu that becomes disabled after mount', async () => {
      const { rerender } = await renderSettled(
        <Lab instruments={[Staged]} labChrome={menu([row('a')])}>
          <Grab />
        </Lab>,
        { wrapper: withIcons },
      );
      expect(enabledOf('lab.item.x-menu/a')).toEqual({ enabled: true });
      await act(async () => {
        rerender(
          <Lab
            instruments={[Staged]}
            labChrome={menu([row('a')], { disabled: true, disabledReason: 'Busy' })}
          >
            <Grab />
          </Lab>,
        );
      });
      expect(enabledOf('lab.item.x-menu/a')).toEqual({ enabled: false, reason: 'Busy' });
    });

    describe('a row with an href', () => {
      it('runs, then goes to its href, as the header does', async () => {
        window.location.hash = '';
        const order: string[] = [];
        const own = vi.fn(() => order.push(`ran at '${window.location.hash}'`));
        const entries: MenuEntry[] = [
          row('docs', { href: '#lab-docs', run: own }),
          {
            kind: 'submenu',
            key: 'more',
            label: 'More',
            entries: [row('deep', { href: '#lab-deep' })],
          },
        ];
        await renderSettled(
          <Lab instruments={[Staged]} labChrome={menu(entries)}>
            <Grab />
          </Lab>,
          { wrapper: withIcons },
        );
        await trigger('lab.item.x-menu/docs');
        expect(order).toEqual(["ran at ''"]);
        expect(window.location.hash).toBe('#lab-docs');
        await trigger('lab.item.x-menu/more/deep');
        expect(window.location.hash).toBe('#lab-deep');
        window.location.hash = '';
      });

      it('goes nowhere while it is disabled', async () => {
        window.location.hash = '';
        await renderSettled(
          <Lab
            instruments={[Staged]}
            labChrome={menu([row('docs', { href: '#lab-off', disabled: true })])}
          >
            <Grab />
          </Lab>,
          { wrapper: withIcons },
        );
        expect(enabledOf('lab.item.x-menu/docs').enabled).toBe(false);
        await trigger('lab.item.x-menu/docs');
        expect(window.location.hash).toBe('');
      });
    });
  });

  it('reports a disabled header item’s reason as its command’s', async () => {
    const labChrome: LabContribution[] = [
      {
        id: 'x-off',
        region: 'header',
        item: {
          icon: icon('ui:add'),
          label: 'Off',
          disabled: true,
          disabledReason: 'Nothing to publish',
          onActivate: () => {},
        },
      },
    ];
    await renderSettled(
      <Lab instruments={[Staged]} labChrome={labChrome}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    const off = registry?.list().find((a) => a.id === 'lab.item.x-off');
    if (!off) throw new Error('no command');
    expect(checkEnabled(off)).toEqual({ enabled: false, reason: 'Nothing to publish' });
  });

  it('gives a header item’s command the glyph, shortcut and grade its button shows', async () => {
    const glyph = icon('ui:add');
    const labChrome: LabContribution[] = [
      {
        id: 'x-wipe',
        region: 'header',
        item: {
          icon: glyph,
          label: 'Wipe',
          shortcut: { key: 'Backspace', mod: true },
          danger: true,
          onActivate: () => {},
        },
      },
    ];
    await renderSettled(
      <Lab instruments={[Staged]} labChrome={labChrome}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    expect(registry?.list().find((a) => a.id === 'lab.item.x-wipe')).toMatchObject({
      icon: glyph,
      shortcut: formatShortcut({ key: 'Backspace', mod: true }),
      grade: 'danger',
    });
  });

  it('registers nothing for a header render contribution', async () => {
    const labChrome: LabContribution[] = [{ id: 'x-render', region: 'header', render: () => null }];
    await renderSettled(
      <Lab instruments={[Staged]} labChrome={labChrome}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    expect(ids().filter((id) => id.includes('x-render'))).toEqual([]);
  });

  it("leaves lab.zoom in place beside a header item whose id is 'zoom'", async () => {
    const onActivate = vi.fn();
    const labChrome: LabContribution[] = [
      { id: 'zoom', region: 'header', item: { icon: icon('ui:add'), label: 'Mine', onActivate } },
    ];
    await renderSettled(
      <Lab instruments={[Staged]} labChrome={labChrome}>
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    expect(registry?.list().find((a) => a.id === 'lab.zoom')?.label).not.toBe('Mine');
    expect(registry?.list().find((a) => a.id === 'lab.item.zoom')?.label).toBe('Mine');
  });

  it.each([
    ['header={false}', { header: false }],
    ['present', { present: true }],
  ] as const)("runs a header item's keys with %s", async (_, props) => {
    const onActivate = vi.fn();
    const labChrome: LabContribution[] = [
      {
        id: 'fg-info',
        region: 'header',
        item: {
          icon: icon('ui:add'),
          label: 'Info',
          onActivate,
          keys: { kind: 'key', key: 'i', mods: { mod: true } },
        },
      },
    ];
    await renderSettled(<Lab instruments={[Staged]} labChrome={labChrome} {...props} />, {
      wrapper: withIcons,
    });
    await act(async () => {
      fireEvent.keyDown(document.body, { key: 'i', ...MOD });
    });
    expect(onActivate).toHaveBeenCalledTimes(1);
  });
});
