import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ComponentType, ReactElement } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { placedPagesOf, type Scene } from '@weasel-js/core';
import { checkEnabled, createActionDeps, type ActionsRegistry, type DepRegistry } from '@weasel-js/routing';
import { useActionsRegistry, useDepRegistry } from '@weasel-js/routing/react';
import { exportFormats } from '@weasel-js/export';
import { FILLET_CONTROLS_PROMPT } from '@weasel-js/path-tools';
import { storiesOf } from '@weasel-js/ui/testing/composeStory';
import { appActions } from './appCommands/actions';
import meta, * as stories from './CommandBar.stories';
import { EmptyDocument, WithSelection } from './CommandBar.stories';
import { FILE_ACTIONS } from './fileCommands';
import { drawPrefs } from './prefs';
import { withIcons } from './testIcons';

beforeAll(() => {
  if (typeof window !== 'undefined' && !window.localStorage) {
    const store = new Map<string, string>();
    const fakeStorage: Storage = {
      get length() { return store.size; },
      clear: () => store.clear(),
      getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      removeItem: (k: string) => { store.delete(k); },
      setItem: (k: string, v: string) => { store.set(k, String(v)); },
    };
    Object.defineProperty(window, 'localStorage', { configurable: true, get: () => fakeStorage });
  }
});

beforeEach(() => drawPrefs().reset());
afterEach(cleanup);

type Decorator = (story: ComponentType) => ReactElement;
const decoratorOf = (story: { decorators?: unknown }) => (story.decorators as Decorator[])[0]!;

/** A story's bar with a probe beside it that reads the registry and the document the story's host owns. */
function mount(story: { decorators?: unknown }) {
  const seen: { registry?: ActionsRegistry; deps?: DepRegistry } = {};
  function Body() {
    seen.registry = useActionsRegistry() ?? undefined;
    seen.deps = useDepRegistry();
    return <>{meta.render!({}, {} as never)}</>;
  }
  render(decoratorOf(story)(Body), { wrapper: withIcons });
  return { registry: () => seen.registry!, scene: () => seen.deps!.get('scene') as Scene<unknown, string, unknown> | undefined, deps: () => seen.deps! };
}

const named: Record<string, ComponentType> = Object.fromEntries(storiesOf(stories as Record<string, unknown>));
const enabled = (el: HTMLElement) => !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true';

describe('the CommandBar story', () => {
  it('registers every one of the app\'s own actions, as the app does', () => {
    let ids: string[] = [];
    function Probe() {
      ids = (useActionsRegistry()?.list() ?? []).map((a) => a.id);
      return null;
    }
    const decorate = decoratorOf(EmptyDocument);
    const { rerender } = render(decorate(Probe));
    rerender(decorate(Probe));
    expect(ids).toEqual(expect.arrayContaining(appActions.map((a) => a.id)));
  });

  it('enables Copy and Cut in With Selection, over real nodes and the app\'s clipboard', () => {
    const seen = mount(WithSelection);
    for (const id of ['clipboard.copy', 'clipboard.cut']) {
      const action = seen.registry().list().find((a) => a.id === id)!;
      const deps = createActionDeps(action, seen.deps());
      expect({ id, enabled: checkEnabled(action, deps), operands: deps.operands?.get(), clipboard: deps.clipboard !== undefined })
        .toEqual({ id, enabled: { enabled: true }, operands: ['n0', 'n1', 'n2'], clipboard: true });
    }
    const bar = screen.getByRole('toolbar', { name: 'clipboard actions' });
    const copy = within(bar).getByRole('button', { name: 'Copy' });
    expect(enabled(copy), copy.outerHTML).toBe(true);
    expect(enabled(within(bar).getByRole('button', { name: 'Cut' }))).toBe(true);
  });

  it('enables a single-page export once New makes a page', () => {
    const seen = mount(EmptyDocument);
    const format = exportFormats().find((f) => !f.multiRegion)!;
    const exportPage = () => checkEnabled(seen.registry().list().find((a) => a.id === FILE_ACTIONS.exportPage)!, undefined, undefined, { format: format.id });
    expect(exportPage().enabled).toBe(false);
    act(() => { seen.registry().trigger(FILE_ACTIONS.new, { size: 'letter' }); });
    expect(placedPagesOf(seen.scene() as never)).toHaveLength(1);
    expect(exportPage().enabled).toBe(true);
  });

  it('gives each mount a document of its own', () => {
    const a = mount(WithSelection);
    const b = mount(WithSelection);
    expect(a.scene()).toBeDefined();
    expect(a.scene()).not.toBe(b.scene());
  });

  it('opens Simplify and Fillet onto their controls', async () => {
    const Story = named['EmptyDocument']!;
    render(<Story />, { wrapper: withIcons });
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Simplify' })); });
    expect(within(await screen.findByRole('dialog', { name: 'Simplify' })).getByRole('slider', { name: 'Simplify tolerance' })).toBeDefined();
    cleanup();
    render(<Story />, { wrapper: withIcons });
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Fillet' })); });
    expect(within(await screen.findByRole('dialog', { name: 'Fillet' })).getByText(FILLET_CONTROLS_PROMPT)).toBeDefined();
  });

  it("opens a strip's switch menu on a right-click", () => {
    const Story = named['EmptyDocument']!;
    render(<Story />, { wrapper: withIcons });
    const bar = screen.getByRole('toolbar', { name: 'history actions' });
    act(() => { fireEvent.contextMenu(within(bar).getAllByRole('button')[0]!); });
    expect(screen.getByRole('menuitem', { name: 'Show as menu' })).toBeDefined();
  });
});
