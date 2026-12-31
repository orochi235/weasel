import '@weasel-js/theme/tokens.css';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeAll, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { HOME_VIEW, WeaselProvider, worldPoseOf } from '@weasel-js/core';
import { defineAction, type ActionsRegistry } from '@weasel-js/routing';
import { viewWorldToScreen } from '@weasel-js/geom';
import { useScopedTools, useActionsRegistry } from '@weasel-js/routing/react';
import { ICONS } from '../36-large/icons';
import { ID, createFirstScene } from '../47-diagram/document';
import { Registry, RegistryApp } from './Registry';
import { expectPanesFit } from '../37-views/testing/narrowFrame';

beforeAll(async () => {
  await page.viewport(1200, 900);
});
afterEach(cleanup);

/** What the engine answers for the canvas, read beside the app under the same provider. */
interface Engine {
  actions: ActionsRegistry | null;
  tools: ReturnType<typeof useScopedTools>;
}

/** An action of the test's own, registered while the app runs. */
const EXTRA = defineAction({ id: 'guide.extra', label: 'Extra', invoker: { timing: 'immediate', run: () => {} } });

/** The first place two lists of ids differ, or null when they are the same. */
function firstDifference(shown: readonly string[], answered: readonly string[]): string | null {
  for (let i = 0; i < Math.max(shown.length, answered.length); i++) {
    if (shown[i] !== answered[i]) return `row ${i}: shown ${shown[i]}, answered ${answered[i]}`;
  }
  return null;
}

/** The app under its own provider, beside a probe that reads the registries the inspector reads, and ways to open a
 *  tab, read its rows, and press the switches. */
function mount() {
  const engine: Engine = { actions: null, tools: null };
  function Probe() {
    const actions = useActionsRegistry();
    const tools = useScopedTools();
    useEffect(() => {
      engine.actions = actions;
      engine.tools = tools;
    });
    return null;
  }
  const app = render(<WeaselProvider icons={ICONS}><RegistryApp /><Probe /></WeaselProvider>);
  const open = (name: string) => fireEvent.click(app.getByRole('tab', { name }));
  /** The rows of the open tab's list: none while another tab is open. */
  const items = (name: string) => {
    const panel = app.queryByRole('tabpanel', { name });
    return panel ? within(panel).queryAllByRole('listitem') : [];
  };
  const part = (item: HTMLElement, selector: string) => item.querySelector(selector)?.textContent ?? '';
  /** Each row's name: an action's or a tool's id, or a binding's route. */
  const names = (name: string) => items(name).map((item) => part(item, 'code'));
  /** The label and the note of the row named `id`, or empty strings with no such row. */
  const row = (name: string, id: string) => {
    const item = items(name).find((it) => part(it, 'code') === id);
    return { label: item ? part(item, '.registry-label') : '', note: item ? part(item, '.registry-note') : '' };
  };
  const notes = (name: string) => items(name).map((item) => part(item, '.registry-note'));
  const toggle = (name: string) => fireEvent.click(
    within(app.getByRole('toolbar', { name: 'Registrations' })).getByRole('checkbox', { name }),
  );
  const pick = (tool: string) => fireEvent.click(
    within(app.getByRole('toolbar', { name: 'Tools' })).getByRole('button', { name: tool }),
  );
  return { engine, open, names, row, notes, toggle, pick };
}

it('lists every action the registry answers, and an action registered while it runs', async () => {
  const app = mount();
  const listed = () => app.engine.actions?.list().map((action) => action.id) ?? [];
  // Stoat's Paint at the root, and the canvas's own, from its presets.
  await expect.poll(listed).toContain('stoat.paint');
  await expect.poll(() => firstDifference(app.names('Actions'), listed())).toBeNull();

  let release = () => {};
  act(() => {
    release = app.engine.actions!.register(EXTRA);
  });
  await expect.poll(() => app.names('Actions')).toContain('guide.extra');
  expect(firstDifference(app.names('Actions'), listed())).toBeNull();
  act(() => release());
  await expect.poll(() => app.names('Actions')).not.toContain('guide.extra');
  expect(firstDifference(app.names('Actions'), listed())).toBeNull();
});

it('shows a second registrant of Paint over the first, and the first again once it is released', async () => {
  const app = mount();
  const live = () => app.engine.actions?.list().find((action) => action.id === 'stoat.paint')?.label;
  /** The labels of the registrants Paint's live one covers at the root, as the registry's reflection reports them. */
  const covered = () => app.engine.actions?.reflection?.entries()
    .find((entry) => entry.key === 'stoat.paint')?.shadowed.map((r) => r.value.label) ?? [];
  await expect.poll(live).toBe('Paint');
  await expect.poll(() => app.row('Actions', 'stoat.paint').label).toBe('Paint');
  expect(app.row('Actions', 'stoat.paint').note).toBe('root');

  app.toggle('Lock Paint');
  await expect.poll(live).toBe('Paint (locked)');
  await expect.poll(() => app.row('Actions', 'stoat.paint').label).toBe('Paint (locked)');
  expect(covered()).toEqual(['Paint']);
  expect(app.row('Actions', 'stoat.paint').note).toBe(`root, over ${covered().join(', ')}`);

  app.toggle('Lock Paint');
  await expect.poll(live).toBe('Paint');
  await expect.poll(() => app.row('Actions', 'stoat.paint').label).toBe('Paint');
  expect(covered()).toEqual([]);
  expect(app.row('Actions', 'stoat.paint').note).toBe('root');
});

it('lists the tools the canvas publishes, and drops the hand and its bindings when it leaves', async () => {
  const app = mount();
  /** Every tool and always-on entry the canvas's published tools hold, in the inspector's order. */
  const mounted = () => {
    const tools = app.engine.tools;
    return tools ? [...Object.keys(tools.registry), ...tools.ambient.map((entry) => entry.id)] : [];
  };
  await expect.poll(mounted).toContain('hand');
  app.open('Tools');
  await expect.poll(() => firstDifference(app.names('Tools'), mounted())).toBeNull();
  app.open('Bindings');
  await expect.poll(() => app.notes('Bindings')).toContain('hand, inactive');

  app.toggle('Hand tool');
  await expect.poll(mounted).not.toContain('hand');
  await expect.poll(() => app.notes('Bindings')).not.toContain('hand, inactive');
  app.open('Tools');
  await expect.poll(() => firstDifference(app.names('Tools'), mounted())).toBeNull();
  expect(app.names('Tools')).not.toContain('hand');

  app.toggle('Hand tool');
  await expect.poll(() => app.names('Tools')).toContain('hand');
  expect(firstDifference(app.names('Tools'), mounted())).toBeNull();
});

it('marks the bindings of every tool but the active one inactive', async () => {
  const app = mount();
  await expect.poll(() => app.engine.tools?.active).toBe('select');
  app.open('Bindings');
  await expect.poll(() => app.notes('Bindings')).toContain('hand, inactive');
  expect(app.notes('Bindings')).toContain('select');

  app.pick('Hand');
  await expect.poll(() => app.notes('Bindings')).toContain('select, inactive');
  expect(app.notes('Bindings')).toContain('hand');
  expect(app.notes('Bindings')).not.toContain('hand, inactive');
});

it('keeps the canvas and the inspector inside a narrow frame, wherever the seam goes', async () => {
  await expectPanesFit(<Registry />, 'Resize registry');
});

it('keeps every tab inside the inspector in a 320-pixel frame', async () => {
  const app = render(<div style={{ width: 320, height: 640 }}><Registry /></div>);
  const side = app.container.querySelector('.registry-side')!;
  const tabs = app.getAllByRole('tab');
  expect(tabs).toHaveLength(3);
  await expect.poll(() => side.getBoundingClientRect().width).toBeGreaterThan(0);
  const { left, right } = side.getBoundingClientRect();
  for (const tab of tabs) {
    const box = tab.getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(left - 0.5);
    expect(box.right).toBeLessThanOrEqual(right + 0.5);
  }
});

it('draws the menu for a box on a right-click, its Paint row following Lock Paint', async () => {
  const app = mount();
  const canvas = document.querySelector<HTMLCanvasElement>('.registry-workspace canvas, canvas.registry-workspace')!;
  const start = worldPoseOf(createFirstScene(), ID.start)!;
  const rightClickStart = () => {
    const rect = canvas.getBoundingClientRect();
    const at = viewWorldToScreen(HOME_VIEW, { x: start.x + start.width / 2, y: start.y + start.height / 2 });
    canvas.dispatchEvent(new MouseEvent('contextmenu', {
      bubbles: true, cancelable: true, button: 2, clientX: rect.left + at.x, clientY: rect.top + at.y,
    }));
  };
  const menu = () => within(document.body).queryByRole('menu');
  const paint = () => within(menu()!).getByRole('menuitem', { name: /^Paint/ });
  await expect.poll(() => canvas.getBoundingClientRect().width).toBeGreaterThan(0);

  rightClickStart();
  await expect.poll(menu).not.toBeNull();
  expect(paint().textContent).not.toContain('locked');
  expect(paint().getAttribute('aria-disabled')).toBeNull();
  // No row names an action this example leaves unregistered.
  expect(within(menu()!).queryByRole('menuitem', { name: /Add Box/ })).toBeNull();
  fireEvent.keyDown(menu()!, { key: 'Escape' });
  await expect.poll(menu).toBeNull();

  app.toggle('Lock Paint');
  rightClickStart();
  await expect.poll(menu).not.toBeNull();
  await expect.poll(() => paint().textContent).toContain('Paint (locked)');
  expect(paint().getAttribute('aria-disabled')).toBe('true');
});
