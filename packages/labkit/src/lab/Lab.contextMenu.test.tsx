import { act, fireEvent, screen } from '@testing-library/react';
import type { MenuDef } from '@weasel-js/routing';
import { pref } from '@weasel-js/prefs';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { defineInstrument } from '../instrument/defineInstrument';
import { Lab } from './Lab';
import { type LabContextValue, useLabContext } from './LabContext';
import type { LabProps } from './labProps';

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = vi.fn(
    () => null,
  ) as unknown as HTMLCanvasElement['getContext'];
});

const Staged = defineInstrument<Record<string, never>, Record<string, never>>({
  name: 'Staged',
  initialState: () => ({}),
  render: () => null,
  stage: {
    size: { width: 240, height: 160 },
    initialView: { zoom: 1, pan: { x: 0, y: 0 } },
  },
});

const MENUS: readonly MenuDef[] = [
  { id: 'lab', when: {}, menu: pref.group('', { dark: pref.action('lab.mode.dark') }) },
];

let lab: LabContextValue | null = null;
function Grab() {
  lab = useLabContext();
  return null;
}

function mount(props: Partial<LabProps> = {}) {
  return renderSettled(
    <Lab {...({ instruments: [Staged], ...props } as LabProps)}>
      <Grab />
    </Lab>,
    { wrapper: withIcons },
  );
}

const stages = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('.lk-stage'),
];

describe('a lab’s context menus', () => {
  it('opens on a right-click over a trial’s camera and runs a row', async () => {
    const { container } = await mount({ contextMenus: MENUS });
    const host = stages(container)[0] as HTMLElement;
    await act(async () => {
      fireEvent.contextMenu(host, { clientX: 10, clientY: 10 });
    });
    const menu = screen.getByRole('menu');
    expect(menu.textContent).toContain('Dark');
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Dark' }));
    });
    expect(lab?.mode).toBe('dark');
  });

  it('draws the menu inside the lab’s themed root', async () => {
    const { container } = await mount({ contextMenus: MENUS, mode: 'dark' });
    await act(async () => {
      fireEvent.contextMenu(stages(container)[0] as HTMLElement, { clientX: 10, clientY: 10 });
    });
    expect(container.querySelector('.lk-lab')?.contains(screen.getByRole('menu'))).toBe(true);
  });

  it('leaves context-menu gestures to the browser while presenting', async () => {
    const { container } = await mount({ contextMenus: MENUS, present: true });
    const host = stages(container)[0] as HTMLElement;
    await act(async () => {
      expect(fireEvent.contextMenu(host, { clientX: 10, clientY: 10 })).toBe(true);
      expect(fireEvent.keyDown(host, { key: 'F10', shiftKey: true })).toBe(true);
    });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('keeps the browser’s own menu in a lab that declares none', async () => {
    const { container } = await mount();
    const host = stages(container)[0] as HTMLElement;
    let notPrevented = false;
    await act(async () => {
      notPrevented = fireEvent.contextMenu(host, { clientX: 10, clientY: 10 });
    });
    expect(notPrevented).toBe(true);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('mounts one menu host for the lab, whatever the number of trials', async () => {
    const { container } = await mount({ contextMenus: MENUS, opening: ['Staged', 'Staged'] });
    const hosts = stages(container);
    expect(hosts.length).toBe(2);
    await act(async () => {
      fireEvent.contextMenu(hosts[1] as HTMLElement, { clientX: 20, clientY: 20 });
    });
    expect(screen.getAllByRole('menu')).toHaveLength(1);
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Dark' }));
    });
    expect(lab?.mode).toBe('dark');
  });

  it('still suppresses the browser’s menu when no declared menu matches', async () => {
    const none: readonly MenuDef[] = [
      { id: 'body', when: { bodyTarget: 'selected-body' }, menu: MENUS[0]?.menu as never },
    ];
    const { container } = await mount({ contextMenus: none });
    let notPrevented = true;
    await act(async () => {
      notPrevented = fireEvent.contextMenu(stages(container)[0] as HTMLElement, {
        clientX: 10,
        clientY: 10,
      });
    });
    expect(notPrevented).toBe(false);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens a menu declared for empty canvas from neither the mouse nor the keys', async () => {
    const empty: readonly MenuDef[] = [
      { id: 'empty', when: { bodyTarget: 'empty' }, menu: MENUS[0]?.menu as never },
    ];
    const { container } = await mount({ contextMenus: empty });
    const host = stages(container)[0] as HTMLElement;
    await act(async () => {
      fireEvent.contextMenu(host, { clientX: 10, clientY: 10 });
    });
    expect(screen.queryByRole('menu')).toBeNull();
    await act(async () => {
      fireEvent.pointerDown(host, { button: 0, pointerId: 1, clientX: 5, clientY: 5 });
      fireEvent.pointerUp(host, { button: 0, pointerId: 1, clientX: 5, clientY: 5 });
    });
    await act(async () => {
      fireEvent.keyDown(host, { key: 'F10', shiftKey: true });
    });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it.each([
    ['Shift+F10', { key: 'F10', shiftKey: true }],
    ['the ContextMenu key', { key: 'ContextMenu' }],
  ])('opens from %s on a focused camera', async (_name, key) => {
    const { container } = await mount({ contextMenus: MENUS });
    const host = stages(container)[0] as HTMLElement;
    await act(async () => {
      fireEvent.pointerDown(host, { button: 0, pointerId: 1, clientX: 5, clientY: 5 });
      fireEvent.pointerUp(host, { button: 0, pointerId: 1, clientX: 5, clientY: 5 });
    });
    await act(async () => {
      fireEvent.keyDown(host, key);
    });
    expect(screen.getByRole('menu').textContent).toContain('Dark');
  });
});
