import { act, fireEvent, screen } from '@testing-library/react';
import { pref } from '@weasel-js/prefs';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { Disabled } from '@weasel-js/ui/components/Disabled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { LabContribution } from '../chrome';
import { icon } from '../icons.gen';
import { defineInstrument } from '../instrument/defineInstrument';
import { useLabStore } from '../state/context';
import { Lab } from './Lab';
import { type LabContextValue, useLabContext } from './LabContext';
import type { LabProps } from './labProps';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

afterEach(() => {
  history.replaceState(null, '', '/');
});

const Staged = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Staged',
  initialState: () => ({}),
  render: () => null,
  stage: {
    size: { width: 240, height: 160 },
    initialView: { zoom: 1, pan: { x: 0, y: 0 } },
    maxZoom: 4,
  },
});

const Stub = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Stub',
  initialState: () => ({}),
  render: () => null,
});

let lab: LabContextValue | null = null;
function Grab() {
  lab = useLabContext();
  return null;
}

function mount(props: Partial<LabProps> = {}) {
  return renderSettled(
    <Lab {...({ instruments: [Stub], ...props } as LabProps)}>
      <Grab />
    </Lab>,
    { wrapper: withIcons },
  );
}

const title = (name: string) =>
  screen
    .getAllByRole('menuitem', { name })
    .find((el) => el.parentElement?.getAttribute('role') === 'menubar') as HTMLElement;
const row = (name: string) => {
  const rows = [...document.querySelectorAll<HTMLElement>('[role="menu"] [role^="menuitem"]')];
  const found = rows.find((el) => el.textContent?.includes(name));
  if (!found)
    throw new Error(`no row ${name} among ${rows.map((el) => el.textContent).join(', ')}`);
  return found;
};
const open = async (name: string) => {
  await act(async () => {
    fireEvent.pointerDown(title(name));
  });
};
const press = async (el: HTMLElement) => {
  await act(async () => {
    fireEvent.click(el);
  });
};

describe('the lab’s menu bar', () => {
  it('draws a menubar with Lab and View in the header, after the title', async () => {
    const { container } = await mount();
    const bar = screen.getByRole('menubar', { name: 'Lab menu bar' });
    expect([...bar.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent)).toEqual([
      'Lab',
      'View',
    ]);
    const header = container.querySelector('.lk-shell-header');
    const title = container.querySelector('.lk-shell-title');
    if (!header || !title) throw new Error('no header or title');
    expect(header.contains(bar)).toBe(true);
    expect(title.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('runs Add trial from the Lab menu', async () => {
    await mount();
    const before = lab?.trials.length ?? 0;
    await open('Lab');
    await press(row('Add trial'));
    expect(lab?.trials.length).toBe(before + 1);
  });

  it('checks the current mode under View › Theme', async () => {
    await mount({ mode: 'dark' });
    await open('View');
    await press(row('Theme'));
    expect(screen.getByRole('menuitemcheckbox', { name: 'Dark' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('menuitemcheckbox', { name: 'Light' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });

  it('shows forge-style header items and runs them', async () => {
    const onActivate = vi.fn();
    const labChrome: LabContribution[] = [
      {
        id: 'x-hello',
        region: 'header',
        group: 'story',
        item: { icon: icon('ui:add'), label: 'Hello', onActivate },
      },
    ];
    await mount({ labChrome });
    await open('Lab');
    await press(row('Hello'));
    expect(onActivate).toHaveBeenCalledTimes(1);
  });

  it('lists a header menu as a submenu of the Lab menu, and runs its rows', async () => {
    const run = vi.fn();
    const labChrome: LabContribution[] = [
      {
        id: 'x-tools',
        region: 'header',
        item: {
          kind: 'menu',
          label: 'Tools',
          entries: () => [
            { kind: 'item', key: 'one', label: 'One', run },
            { kind: 'separator', key: 'sep' },
            {
              kind: 'submenu',
              key: 'more',
              label: 'More',
              entries: [{ kind: 'item', key: 'two', label: 'Two', run: () => run('two') }],
            },
          ],
        },
      },
    ];
    await mount({ labChrome });
    await open('Lab');
    await press(row('Tools'));
    await press(row('One'));
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('updates a mirrored command as a trial gains and loses samples', async () => {
    const run = vi.fn();
    let updateTrialState: ReturnType<typeof useLabStore>['updateTrialState'] | undefined;
    function GrabWriter() {
      updateTrialState = useLabStore().updateTrialState;
      return null;
    }
    const labChrome: LabContribution[] = [
      {
        id: 'sweep',
        region: 'header',
        item: {
          kind: 'menu',
          label: 'Sweep',
          entries: ({ trials }) => [
            {
              kind: 'item',
              key: 'export',
              label: 'Export',
              disabled: !(trials[0]?.state as { samples?: number[] })?.samples?.length,
              run,
            },
          ],
        },
      },
    ];
    await renderSettled(
      <Lab instruments={[Stub]} labChrome={labChrome}>
        <Grab />
        <GrabWriter />
      </Lab>,
      { wrapper: withIcons },
    );
    const id = lab?.trials[0]?.id;
    if (!id || !updateTrialState) throw new Error('no trial state writer');
    const write = updateTrialState;
    const samples = (values: number[]) => act(async () => write(id, { samples: values }));

    await open('Lab');
    await press(row('Sweep'));
    expect(row('Export')).toHaveAttribute('aria-disabled', 'true');
    await samples([1]);
    expect(row('Export')).not.toHaveAttribute('aria-disabled');
    await samples([]);
    expect(row('Export')).toHaveAttribute('aria-disabled', 'true');
    await samples([2]);
    await press(row('Export'));
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('opens a declared menu by its access letter, with focus in the menu bar', async () => {
    const schema = pref.group('', {
      tools: {
        ...pref.group('Tools', { add: pref.action('lab.add.Stub') }, { as: 'menu' }),
        access: 't',
      },
    });
    await mount({ menus: { schema } });
    expect(screen.getByRole('menubar').textContent).toBe('LabToolsView');
    await act(async () => {
      fireEvent.keyDown(document.body, { key: '†', code: 'KeyT', altKey: true });
    });
    expect(screen.queryByRole('menu')).toBeNull();
    act(() => title('Lab').focus());
    await act(async () => {
      fireEvent.keyDown(title('Lab'), { key: '†', code: 'KeyT', altKey: true });
    });
    expect(screen.getByRole('menu').getAttribute('aria-labelledby')).toBe(title('Tools').id);
  });

  it("binds a declared menu's enum to values and onChange", async () => {
    const onChange = vi.fn();
    const schema = pref.group('', {
      tools: pref.group('Tools', { units: pref.enum('Units', 'px', ['px', 'mm']) }, { as: 'menu' }),
    });
    await mount({ menus: { schema, values: { 'tools.units': 'mm' }, onChange } });
    await open('Tools');
    expect(screen.getByRole('menuitemradio', { name: 'Mm' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await press(screen.getByRole('menuitemradio', { name: 'Px' }));
    expect(onChange).toHaveBeenCalledWith('tools.units', 'px');
  });

  it('focuses the Lab title on F10', async () => {
    await mount();
    await act(async () => {
      fireEvent.keyDown(window, { key: 'F10', code: 'F10' });
    });
    expect(document.activeElement).toBe(title('Lab'));
  });

  it('lists the zoom variants under View, and runs one', async () => {
    await mount({ instruments: [Staged] });
    await open('View');
    const rows = [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map(
      (el) => el.textContent ?? '',
    );
    expect(rows.slice(0, 3).map((r) => r.replace(/(Ctrl|⌘).*$/, ''))).toEqual([
      'Zoom in',
      'Zoom out',
      'Actual size',
    ]);
    expect(screen.getByRole('button', { name: /^Zoom 100%/ })).toBeInTheDocument();
    await press(row('Zoom in'));
    expect(screen.queryByRole('button', { name: /^Zoom 100%/ })).toBeNull();
  });

  it("adds a declared 'lab' menu's rows to the built-in Lab menu", async () => {
    const schema = pref.group('', {
      lab: pref.group(
        'Mine',
        { again: pref.action('lab.add.Stub', { name: 'Another' }) },
        { as: 'menu' },
      ),
    });
    await mount({ menus: { schema } });
    expect(screen.getByRole('menubar').textContent).toBe('LabView');
    const before = lab?.trials.length ?? 0;
    await open('Lab');
    await press(row('Another'));
    expect(lab?.trials.length).toBe(before + 1);
  });

  it.each([
    ['header={false}', { header: false }],
    ['present', { present: true }],
    ['menuBar={false}', { menuBar: false }],
  ] as const)('draws no menu bar, and F10 does nothing, with %s', async (_, props) => {
    await mount(props);
    expect(screen.queryByRole('menubar')).toBeNull();
    await act(async () => {
      fireEvent.keyDown(window, { key: 'F10', code: 'F10' });
    });
    expect(document.activeElement?.getAttribute('role')).not.toBe('menuitem');
  });

  it('keeps every header control in the header', async () => {
    const { container } = await mount();
    const header = container.querySelector('.lk-shell-header');
    if (!header) throw new Error('no header');
    expect(header.contains(screen.getByRole('button', { name: 'Add trial' }))).toBe(true);
    expect(header.contains(screen.getByRole('toolbar', { name: 'Zoom' }))).toBe(true);
    expect(header.contains(screen.getByRole('button', { name: /^Theme: / }))).toBe(true);
  });

  // The narrow header hides these by a container query only a browser runs; LabFit checks that.
  it('marks the header controls the menus also hold, and only while there are menus', async () => {
    const yielding = () =>
      [...document.querySelectorAll('.lk-lab-header__in-menus')].map((el) =>
        [...el.querySelectorAll('[aria-label], button')].map(
          (c) => c.getAttribute('aria-label') ?? c.textContent,
        ),
      );
    const { unmount } = await mount();
    expect(yielding().flat()).toEqual(
      expect.arrayContaining(['Zoom', 'Add trial', expect.stringMatching(/^Theme: /)]),
    );
    unmount();
    await mount({ menuBar: false });
    expect(yielding()).toEqual([]);
    expect(screen.getByRole('toolbar', { name: 'Zoom' })).toBeInTheDocument();
  });

  describe('the header controls give way only to menus really offered', () => {
    /** The header controls marked as the menus' to hold, by label. */
    const yielding = () =>
      [...document.querySelectorAll('.lk-lab-header__in-menus')].flatMap((el) =>
        [...el.querySelectorAll('[aria-label], button')].map(
          (c) => c.getAttribute('aria-label') ?? c.textContent ?? '',
        ),
      );
    const has = (label: string | RegExp) =>
      yielding().some((l) => (typeof label === 'string' ? l === label : label.test(l)));
    const flag = (on: boolean) => ({ 'tools.on': on });
    const tools = pref.group('Tools', { on: pref.boolean('On', true) }, { as: 'menu' });
    const off = { path: 'tools.on', is: true } as const;

    it('none, while a condition on the whole bar hides it', async () => {
      const schema = { ...pref.group('', { tools }), showIf: off };
      await mount({ instruments: [Staged], menus: { schema, values: flag(false) } });
      expect(screen.queryByRole('menubar')?.textContent ?? '').toBe('');
      expect(yielding()).toEqual([]);
    });

    it('add trial to a shown Lab, while zoom and the theme stay out of a hidden View', async () => {
      const view = { ...pref.group('Mine', {}, { as: 'menu' }), showIf: off };
      const schema = pref.group('', { tools, view });
      await mount({ instruments: [Staged], menus: { schema, values: flag(false) } });
      expect(has('Add trial')).toBe(true);
      expect(has('Zoom')).toBe(false);
      expect(has(/^Theme: /)).toBe(false);
    });

    it('nothing to a disabled title', async () => {
      const labMenu = { ...pref.group('Mine', {}, { as: 'menu' }), enableIf: off };
      const schema = pref.group('', { tools, lab: labMenu });
      await mount({ instruments: [Staged], menus: { schema, values: flag(false) } });
      expect(has('Add trial')).toBe(false);
      expect(has('Zoom')).toBe(true);
    });

    it('follows the disabled scope while mounted', async () => {
      const tree = (when: boolean) => (
        <Disabled when={when}>
          <Lab instruments={[Staged]} />
        </Disabled>
      );
      const { rerender } = await renderSettled(tree(false), { wrapper: withIcons });
      expect(has('Add trial')).toBe(true);
      await act(async () => rerender(tree(true)));
      expect(title('Lab')).toHaveAttribute('aria-disabled', 'true');
      expect(yielding()).toEqual([]);
      await act(async () => rerender(tree(false)));
      expect(has('Add trial')).toBe(true);
      expect(has('Zoom')).toBe(true);
    });

    it('follows a condition that flips while mounted', async () => {
      const view = { ...pref.group('Mine', {}, { as: 'menu' }), showIf: off };
      const schema = pref.group('', { tools, view });
      const lab = (on: boolean) => (
        <Lab instruments={[Staged]} menus={{ schema, values: flag(on) }}>
          <Grab />
        </Lab>
      );
      const { rerender } = await renderSettled(lab(false), { wrapper: withIcons });
      expect(has('Zoom')).toBe(false);
      await act(async () => rerender(lab(true)));
      expect(has('Zoom')).toBe(true);
    });

    it('keeps focus on zoom when the menu bar goes', async () => {
      const lab = (menuBar: boolean) => (
        <Lab instruments={[Staged]} menuBar={menuBar}>
          <Grab />
        </Lab>
      );
      const { rerender } = await renderSettled(lab(true), { wrapper: withIcons });
      const zoom = screen.getByRole('button', { name: /^Zoom 100%/ });
      act(() => zoom.focus());
      await act(async () => rerender(lab(false)));
      expect(screen.queryByRole('menubar')).toBeNull();
      expect(document.activeElement).toBe(zoom);
      expect(zoom.isConnected).toBe(true);
    });
  });
});
