import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { type ActionsRegistry, createScene, type MenuHost, SceneCanvas, type ToolsApi, useActionsRegistry, useCommand, useMenuHost } from '@weasel-js/core';
import { memo, StrictMode, useState } from 'react';
import { pref } from '@weasel-js/prefs';
import { createMemoryAdapter } from '@weasel-js/storage';
import { renderWithIcons as render } from '@weasel-js/ui/testing/withIcons';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { EDITOR_ACTIONS } from './editorCommands';
import { useEditorPrefs } from './editorPrefs';
import { EditorShell } from './EditorShell';
import { menuRun } from './menuBar';
import { usePublishEditorTools } from './shortcutSheet';
import { SHAPE_TOOLS } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  proto.getContext = vi.fn(() => null);
});
afterEach(() => cleanup());

const PREFS = pref.group('Test preferences', {
  view: pref.group('View', { grid: pref.boolean('Show grid', false) }),
});
const prefs = () => ({ schema: PREFS, storage: createMemoryAdapter(new Map()), prefix: 'test.prefs/' });

// jsdom is not an Apple platform, so mod is Ctrl.
const key = (init: KeyboardEventInit) => act(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
});
const modComma = () => key({ key: ',', code: 'Comma', ctrlKey: true });

let registry: ActionsRegistry | null = null;
function Probe({ run }: { run?: () => void }) {
  registry = useActionsRegistry();
  useCommand('test.q', 'Q', () => run?.(), { keys: { kind: 'key', key: 'q' } });
  return null;
}

const scene = () => createScene<{ kind: 'rect' }, 'main', { x: number; y: number; width: number; height: number }>(
  { systemLayers: [{ id: 'main' }] },
);

let prefsStore: ReturnType<typeof useEditorPrefs> = null;
function PrefsProbe() {
  prefsStore = useEditorPrefs();
  return null;
}

/** Publishes `tools` under a new tool sets array on every render; `tick` only makes it render. */
const InlineSetsWorkspace = memo(function InlineSetsWorkspace({ label, tools }: { label: string; tools: ToolsApi | null; tick?: number }) {
  usePublishEditorTools(tools, [{ ...SHAPE_TOOLS, label }]);
  return null;
});

function InlineSetsShell({ tick }: { tick: number }) {
  const [tools, setTools] = useState<ToolsApi | null>(null);
  return (
    <EditorShell>
      <SceneCanvas features={[presets.draw]} scene={scene()} layers={{}} width={64} height={64} defaultTools={[SHAPE_TOOLS]} onToolsCreated={setTools} />
      <InlineSetsWorkspace label="A" tools={tools} tick={tick} />
      <InlineSetsWorkspace label="B" tools={tools} />
    </EditorShell>
  );
}

describe('EditorShell', () => {
  it('opens the preferences dialog from its command', () => {
    render(<EditorShell prefs={prefs()}><Probe /></EditorShell>);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => { registry?.trigger(EDITOR_ACTIONS.preferences); });
    expect(screen.getByRole('dialog', { name: 'Test preferences' })).toBeTruthy();
  });

  it('binds Mod+, to Preferences…, with no canvas mounted', () => {
    render(<EditorShell prefs={prefs()}><Probe /></EditorShell>);
    const action = registry?.list().find((a) => a.id === EDITOR_ACTIONS.preferences);
    expect(action?.label).toBe('Preferences…');
    modComma();
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('takes its key, label, and group from `preferences`, and registers nothing for `null`', () => {
    const { unmount } = render(
      <EditorShell prefs={prefs()} preferences={{ label: 'Settings', keys: null, group: 'app' }}><Probe /></EditorShell>,
    );
    const action = registry?.list().find((a) => a.id === EDITOR_ACTIONS.preferences);
    expect(action).toMatchObject({ label: 'Settings', group: 'app' });
    expect(action?.defaultBinding).toBeUndefined();
    unmount();
    render(<EditorShell prefs={prefs()} preferences={null}><Probe /></EditorShell>);
    expect(registry?.list().some((a) => a.id === EDITOR_ACTIONS.preferences)).toBe(false);
  });

  it('closes the store its prefs options open when it unmounts, under StrictMode too', async () => {
    const { unmount } = render(<StrictMode><EditorShell prefs={prefs()}><PrefsProbe /></EditorShell></StrictMode>);
    expect(prefsStore?.closed).toBe(false);
    unmount();
    await new Promise((r) => setTimeout(r, 0));
    expect(prefsStore?.closed).toBe(true);
  });

  it('drops the store and its command once its prefs options are taken away', () => {
    const options = prefs();
    const { rerender } = render(<EditorShell prefs={options}><Probe /><PrefsProbe /></EditorShell>);
    expect(prefsStore).not.toBeNull();
    rerender(<EditorShell><Probe /><PrefsProbe /></EditorShell>);
    expect(prefsStore).toBeNull();
    expect(registry?.list().some((a) => a.id === EDITOR_ACTIONS.preferences)).toBe(false);
    modComma();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the shortcut sheet on Shift+/, listing the tools a canvas publishes', () => {
    function Workspace() {
      const [tools, setTools] = useState<ToolsApi | null>(null);
      usePublishEditorTools(tools, [SHAPE_TOOLS]);
      return <SceneCanvas features={[presets.draw]} scene={scene()} layers={{}} width={64} height={64} defaultTools={[SHAPE_TOOLS]} onToolsCreated={setTools} />;
    }
    render(<EditorShell><Probe /><Workspace /></EditorShell>);
    key({ key: '?', code: 'Slash', shiftKey: true });
    const sheet = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
    expect(within(within(sheet).getByRole('region', { name: 'Shapes' })).getByText('Rectangle')).toBeTruthy();
    expect(within(sheet).getAllByRole('listitem').map((li) => li.textContent)).toContain('QQ');
  });

  it('falls back to a publisher still mounted when another stops publishing', () => {
    // Every workspace publishes one canvas's tools: a canvas apiece costs seconds and tests nothing more here.
    function Workspace({ label, tools }: { label: string; tools: ToolsApi | null }) {
      const [sets] = useState(() => [{ ...SHAPE_TOOLS, label }]);
      usePublishEditorTools(tools, sets);
      return null;
    }
    function Shell({ labels }: { labels: string[] }) {
      const [tools, setTools] = useState<ToolsApi | null>(null);
      return (
        <EditorShell>
          <Probe />
          <SceneCanvas features={[presets.draw]} scene={scene()} layers={{}} width={64} height={64} defaultTools={[SHAPE_TOOLS]} onToolsCreated={setTools} />
          {labels.map((l) => <Workspace key={l} label={l} tools={tools} />)}
        </EditorShell>
      );
    }
    const shown = () => {
      key({ key: '?', code: 'Slash', shiftKey: true });
      const sheet = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
      const names = ['A', 'B', 'C'].filter((n) => within(sheet).queryByRole('region', { name: n }) !== null);
      fireEvent.keyDown(sheet, { key: 'Escape' });
      return names;
    };
    const shell = (...labels: string[]) => <Shell labels={labels} />;
    const { rerender } = render(shell('A', 'B'));
    expect(shown()).toEqual(['B']);
    // The newest leaving gives the sheet back to the one before it.
    rerender(shell('A'));
    expect(shown()).toEqual(['A']);
    // An older one leaving takes nothing from the newest.
    rerender(shell('A', 'C'));
    rerender(shell('C'));
    expect(shown()).toEqual(['C']);
  });

  it('keeps the newest publisher shown while an older one passes a new toolSets array each render', () => {
    const shown = () => {
      key({ key: '?', code: 'Slash', shiftKey: true });
      const sheet = screen.getByRole('dialog', { name: 'Keyboard shortcuts' });
      const names = ['A', 'B'].filter((n) => within(sheet).queryByRole('region', { name: n }) !== null);
      fireEvent.keyDown(sheet, { key: 'Escape' });
      return names;
    };
    const { rerender } = render(<InlineSetsShell tick={0} />);
    expect(shown()).toEqual(['B']);
    rerender(<InlineSetsShell tick={1} />);
    expect(shown()).toEqual(['B']);
  });

  it('registers no shortcut sheet for `shortcuts={null}`', () => {
    render(<EditorShell shortcuts={null}><Probe /></EditorShell>);
    expect(registry?.list().some((a) => a.id === EDITOR_ACTIONS.shortcuts)).toBe(false);
  });

  it("runs an app command's key with no canvas mounted", () => {
    const run = vi.fn();
    render(<EditorShell><Probe run={run} /></EditorShell>);
    key({ key: 'q' });
    expect(run).toHaveBeenCalledTimes(1);
  });

  it('runs a command key once while a canvas holds the keys', () => {
    const run = vi.fn();
    render(
      <EditorShell>
        <Probe run={run} />
        <SceneCanvas features={[presets.draw]} scene={scene()} layers={{}} width={64} height={64} claimKeys />
      </EditorShell>,
    );
    key({ key: 'q' });
    expect(run).toHaveBeenCalledTimes(1);
    fireEvent.pointerDown(document.querySelector('canvas')!, { button: 1, pointerId: 1 });
    fireEvent.pointerUp(document.querySelector('canvas')!, { button: 1, pointerId: 1 });
    key({ key: 'q' });
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('draws the menu bar from contributions, in title order, and redraws it for new ones', () => {
    const file = { open: menuRun({ q: 'test.q' }) };
    const { rerender } = render(<EditorShell menus={{ file }}><Probe /></EditorShell>);
    const titles = () => within(screen.getByRole('menubar')).getAllByRole('menuitem').map((t) => t.textContent);
    expect(titles()).toEqual(['File', 'Edit']);
    rerender(<EditorShell menus={{ view: { prefs: menuRun({ p: EDITOR_ACTIONS.preferences }) }, file }}><Probe /></EditorShell>);
    expect(titles()).toEqual(['File', 'Edit', 'View']);
  });

  it('hands an inline menu bar to the topbar, and draws a row one above it', () => {
    const menus = { file: {} };
    const topbar = (bar: unknown) => <div data-testid="topbar">{bar as never}</div>;
    const { unmount } = render(<EditorShell menus={menus} menuBar="inline" topbar={topbar} />);
    expect(within(screen.getByTestId('topbar')).getByRole('menubar')).toBeTruthy();
    unmount();
    render(<EditorShell menus={menus} topbar={topbar} />);
    expect(within(screen.getByTestId('topbar')).queryByRole('menubar')).toBeNull();
    expect(screen.getByRole('menubar')).toBeTruthy();
  });

  describe('context menus', () => {
    let host: MenuHost | null = null;
    function HostProbe() {
      host = useMenuHost();
      return null;
    }
    const rightClick = () => act(() => {
      document.querySelector('canvas')!.dispatchEvent(
        new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 32, clientY: 32 }),
      );
    });
    const shown = () => host?.current()?.entries.flatMap((e) => (e.kind === 'item' ? [e.label] : [])) ?? null;

    it('opens editor.canvas on a right-click on empty canvas', () => {
      render(
        <EditorShell>
          <SceneCanvas features={[presets.draw]} scene={scene()} layers={{}} width={64} height={64}>
            <HostProbe />
          </SceneCanvas>
        </EditorShell>,
      );
      rightClick();
      expect(shown()).toEqual(['Paste', 'Select All', 'Undo', 'Redo']);
    });

    it('installs none with `contextMenus={false}`', () => {
      render(
        <EditorShell contextMenus={false}>
          <SceneCanvas features={[presets.draw]} scene={scene()} layers={{}} width={64} height={64}>
            <HostProbe />
          </SceneCanvas>
        </EditorShell>,
      );
      rightClick();
      expect(shown()).toBeNull();
    });
  });
});
