import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within, waitFor } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { PAGE_TEMPLATES } from '@weasel-js/diagram-formats';
import { defaultToastQueue } from '@weasel-js/ui/components/Toast';
import { asNodeId, createScene } from '@weasel-js/core';
import { ORG_CHART_TYPE } from '@weasel-js/diagram';
import { App } from './App';
import { CHART_LAYERS, CHART_REGISTRY, type ChartData, type ChartLayer, type ChartPose } from './chartDocument';
import { CHART_SCENE_KEY, chartToJson, emptyChart } from './chartPersistence';
import { PIPELINE_STORAGE_KEY } from './pipeline/usePipelineDoc';
import { chartPrefs } from './prefs';
import { reportFailure } from './reportFailure';
import { withIcons } from './testIcons';

// Mounting the app takes up to ~1.2 s a test alone, and blows the 5 s default under a full fleet run.
vi.setConfig({ testTimeout: 20_000 });

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as { getContext: (...args: unknown[]) => unknown };
  proto.getContext = vi.fn(() => null);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    { x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, toJSON: () => ({}) },
  );
});
afterEach(async () => {
  cleanup();
  // The session's last save, run on unmount, lands a task later; clear storage after it.
  await new Promise((resolve) => setTimeout(resolve, 0));
  // The store caches what it read, so clearing storage alone would leak prefs into the next test.
  chartPrefs().reset();
  localStorage.clear();
  act(() => { defaultToastQueue.clear(); });
});

const mount = () => render(<App />, { wrapper: withIcons });

/** Opens a menu-bar menu and clicks the row whose label starts with `row`. */
function choose(menu: string, ...rows: string[]): void {
  act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: menu })); });
  for (const row of rows) {
    const open = screen.getAllByRole('menu').at(-1)!;
    const item = [...open.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find((el) => el.textContent?.startsWith(row));
    act(() => { fireEvent.click(item!); });
  }
}

describe('App', () => {
  it('shows the File, Edit and Mode menus and a canvas', () => {
    const { container } = mount();
    for (const name of ['File', 'Edit', 'Mode']) {
      expect(screen.getByRole('menuitem', { name })).toBeTruthy();
    }
    expect(container.querySelector('canvas')).not.toBeNull();
  });

  it('swaps in the pipeline workspace from Mode › Pipeline, and back', () => {
    mount();
    expect(screen.queryByRole('grid', { name: 'Stages' })).toBeNull();
    choose('Mode', 'Pipeline');
    expect(screen.getByRole('grid', { name: 'Stages' })).toBeTruthy();
    expect(screen.getByText('Select a stage to edit its params.')).toBeTruthy();
    choose('Mode', 'Chart');
    expect(screen.queryByRole('grid', { name: 'Stages' })).toBeNull();
    expect(screen.getByRole('toolbar', { name: 'Flowchart' })).toBeTruthy();
  });

  it("keeps pipeline mode's undo history through a visit to chart mode", async () => {
    mount();
    choose('Mode', 'Pipeline');
    act(() => { fireEvent.click(screen.getByRole('row', { name: 'Blur' })); });
    const stages = () => (JSON.parse(localStorage.getItem(PIPELINE_STORAGE_KEY) ?? '{"pipeline":{"stages":[]}}') as { pipeline: { stages: unknown[] } }).pipeline.stages;
    await waitFor(() => expect(stages()).toHaveLength(1));
    choose('Mode', 'Chart');
    choose('Mode', 'Pipeline');
    choose('Edit', 'Undo');
    await waitFor(() => expect(stages()).toHaveLength(0));
  });

  it('keeps the chart through a visit to pipeline mode, though its save failed', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('full', 'QuotaExceededError'); });
    mount();
    choose('Page', 'Add Page');
    act(() => { fireEvent.click(within(screen.getByRole('dialog', { name: 'Add Page' })).getByRole('button', { name: 'Add' })); });
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    choose('Mode', 'Pipeline');
    choose('Mode', 'Chart');
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    vi.mocked(Storage.prototype.setItem).mockRestore();
  });

  it('gives pipeline mode a File menu of its own', () => {
    mount();
    choose('Mode', 'Pipeline');
    act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'File' })); });
    const rows = [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    expect(rows.map((r) => r.children[1]!.textContent)).toEqual(['New', 'Open…', 'Save']);
  });

  it('gives pipeline mode View › Look, and keeps the look picked through a visit to chart mode', () => {
    mount();
    choose('Mode', 'Pipeline');
    const looks = () => {
      act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'View' })); });
      const look = [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')]
        .find((el) => el.textContent?.startsWith('Look'))!;
      act(() => { fireEvent.click(look); });
      return [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    };
    const held = (rows: HTMLElement[]) => rows.filter((r) => r.getAttribute('aria-checked') === 'true').map((r) => r.children[1]!.textContent);
    const rows = looks();
    expect(rows.map((r) => r.children[1]!.textContent)).toEqual(['Node graph', 'Rack', 'Lanes']);
    expect(held(rows)).toEqual(['Node graph']);
    act(() => { fireEvent.click(rows[1]!); });
    choose('Mode', 'Chart');
    choose('Mode', 'Pipeline');
    expect(held(looks())).toEqual(['Rack']);
  });

  it('turns the rack down a column from View › Rack Direction, which only Rack enables', () => {
    mount();
    choose('Mode', 'Pipeline');
    const directions = () => {
      act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'View' })); });
      const sub = [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')]
        .find((el) => el.textContent?.startsWith('Rack Direction'))!;
      act(() => { fireEvent.click(sub); });
      return [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    };
    const off = directions();
    expect(off.map((r) => r.children[1]!.textContent)).toEqual(['Across', 'Down']);
    expect(off.every((r) => r.getAttribute('aria-disabled') === 'true')).toBe(true);
    cleanup();
    chartPrefs().set('pipeline.look', 'rack');
    mount();
    choose('Mode', 'Pipeline');
    const on = directions();
    expect(on.map((r) => r.getAttribute('aria-disabled'))).not.toContain('true');
    act(() => { fireEvent.click(on[1]!); });
    expect(chartPrefs().get('pipeline.rackDirection')).toBe('down');
  });

  it('opens Preferences from View in chart mode', () => {
    mount();
    expect(screen.queryByRole('dialog')).toBeNull();
    choose('View', 'Preferences');
    expect(within(screen.getByRole('dialog')).getByText('Show grid')).toBeTruthy();
  });

  it('opens Preferences on Mod+,', () => {
    mount();
    // jsdom is not an Apple platform, so mod is Ctrl.
    act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: ',', code: 'Comma', ctrlKey: true, cancelable: true })); });
    expect(within(screen.getByRole('dialog')).getByText('Show grid')).toBeTruthy();
  });

  it('flips the grid and snapping prefs from View in chart mode, each row held while its pref is on', () => {
    mount();
    const rows = () => {
      act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'View' })); });
      return [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    };
    const label = (r: HTMLElement) => r.children[1]!.textContent;
    const first = rows();
    expect(first.map(label)).toEqual(['Show grid', 'Snap to grid', 'Snap to other shapes', 'Snap to equal gaps', 'Preferences…']);
    act(() => { fireEvent.click(first[0]!); });
    expect(chartPrefs().get('view.gridVisible')).toBe(true);
    choose('View', 'Snap to grid');
    expect(chartPrefs().get('view.snapToGrid')).toBe(true);
    const again = rows();
    expect(again.filter((r) => r.getAttribute('aria-checked') === 'true').map(label))
      .toEqual(['Show grid', 'Snap to grid', 'Snap to other shapes', 'Snap to equal gaps']);
    act(() => { fireEvent.click(again[0]!); });
    expect(chartPrefs().get('view.gridVisible')).toBe(false);
  });

  it("flips the grid prefs from Mod+' and Mod+Shift+;, and shows them in View", () => {
    mount();
    // jsdom is not an Apple platform, so mod is Ctrl. Shift makes the ; key type ':'.
    const press = (init: KeyboardEventInit) => {
      act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { ...init, ctrlKey: true, bubbles: true, cancelable: true })); });
    };
    press({ key: "'", code: 'Quote' });
    expect(chartPrefs().get('view.gridVisible')).toBe(true);
    press({ key: ':', code: 'Semicolon', shiftKey: true });
    expect(chartPrefs().get('view.snapToGrid')).toBe(true);
    press({ key: "'", code: 'Quote' });
    expect(chartPrefs().get('view.gridVisible')).toBe(false);
    act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'View' })); });
    const rows = [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    const shown = (r: HTMLElement) => [...r.children].slice(1).map((c) => c.textContent).join(' ');
    expect(rows.slice(0, 2).map(shown)).toEqual(["Show grid Ctrl+'", 'Snap to grid Ctrl+Shift+;']);
  });

  it('opens Preferences from View in pipeline mode', () => {
    mount();
    choose('Mode', 'Pipeline');
    choose('View', 'Preferences');
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('keeps the pipeline look across a remount', async () => {
    const first = mount();
    choose('Mode', 'Pipeline');
    act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'View' })); });
    const rows = () => [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    act(() => { fireEvent.click(rows().find((el) => el.textContent?.startsWith('Look'))!); });
    act(() => { fireEvent.click(rows().find((el) => el.textContent?.startsWith('Lanes'))!); });
    first.unmount();
    await chartPrefs().flush();
    expect(localStorage.getItem('weaselchart.prefs/pipeline.look')).toContain('lanes');

    mount();
    choose('Mode', 'Pipeline');
    act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'View' })); });
    act(() => { fireEvent.click(rows().find((el) => el.textContent?.startsWith('Look'))!); });
    const held = rows().filter((el) => el.getAttribute('aria-checked') === 'true').map((el) => el.children[1]!.textContent);
    expect(held).toEqual(['Lanes']);
  });

  it('gives pipeline mode Format › Connector › Reset route', () => {
    mount();
    choose('Mode', 'Pipeline');
    act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'Format' })); });
    const connector = [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')]
      .find((el) => el.textContent?.startsWith('Connector'))!;
    act(() => { fireEvent.click(connector); });
    const rows = [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    expect(rows.map((r) => r.children[1]!.textContent)).toEqual(['Reset route']);
  });

  it("points pipeline mode's Edit menu at the pipeline's own undo", () => {
    mount();
    choose('Mode', 'Pipeline');
    act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'Edit' })); });
    const rows = [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    // A row's second child is its label; the shortcut follows it.
    expect(rows.map((r) => r.children[1]!.textContent)).toEqual(['Undo', 'Redo', 'Delete']);
  });

  it('gives chart and pipeline modes a Page menu offering Add Page and Delete Page', () => {
    mount();
    const tabs = () => screen.getAllByRole('tab').map((t) => t.textContent);
    expect(tabs()).toEqual(['Page 1']);
    choose('Page', 'Add Page');
    act(() => { fireEvent.click(within(screen.getByRole('dialog', { name: 'Add Page' })).getByRole('button', { name: 'Add' })); });
    expect(tabs()).toEqual(['Page 1', 'Page 2']);
    choose('Page', 'Delete Page');
    expect(tabs()).toHaveLength(1);
    choose('Edit', 'Undo');
    expect(tabs()).toHaveLength(2);
    choose('Mode', 'Pipeline');
    act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'Page' })); });
    const rows = [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    const labels = rows.map((r) => r.textContent ?? '');
    expect(labels.some((l) => l.startsWith('Add Page'))).toBe(true);
    expect(labels.some((l) => l.startsWith('Delete Page'))).toBe(true);
  });

  it('picks a theme from Format › Theme, holding the one in use, and undoes it in one step', () => {
    mount();
    const themes = () => {
      act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'Format' })); });
      const theme = [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')]
        .find((el) => el.textContent?.startsWith('Theme'))!;
      act(() => { fireEvent.click(theme); });
      return [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    };
    const held = (rows: HTMLElement[]) => rows.filter((r) => r.getAttribute('aria-checked') === 'true').map((r) => r.children[1]!.textContent);
    const rows = themes();
    expect(rows.map((r) => r.children[1]!.textContent)).toEqual([
      'Paper', 'Night', 'Blueprint', 'Pastel', 'Mono', 'Edit Theme…', 'Import Theme…', 'Export Theme…',
    ]);
    expect(held(rows)).toEqual(['Paper']);
    act(() => { fireEvent.click(rows[1]!); });
    expect(held(themes())).toEqual(['Night']);
    act(() => { fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }); });
    choose('Edit', 'Undo');
    expect(held(themes())).toEqual(['Paper']);
  });

  it('opens the Theme panel in the Format sidebar from Format › Theme › Edit Theme…', () => {
    mount();
    const format = screen.getByRole('complementary', { name: 'Format' });
    expect(within(format).queryByRole('heading', { name: 'Theme' })).toBeNull();
    choose('Format', 'Theme', 'Edit Theme…');
    expect(within(format).getByRole('heading', { name: 'Theme' })).toBeTruthy();
    act(() => { fireEvent.click(within(format).getByRole('button', { name: 'Close theme' })); });
    expect(within(format).queryByRole('heading', { name: 'Theme' })).toBeNull();
  });

  it('gives chart mode a Format sidebar with the Style panel', () => {
    mount();
    const format = screen.getByRole('complementary', { name: 'Format' });
    expect(within(format).getByText('Select shapes or connectors to style them.')).toBeTruthy();
  });

  it('starts a new chart of the type picked in File › New…, and leaves the chart alone on Cancel', () => {
    mount();
    const panels = () => [...document.querySelectorAll('[role="toolbar"]')].map((t) => t.getAttribute('aria-label')).filter((n) => n !== null);
    fireEvent.click(screen.getByRole('button', { name: /More shapes/ }), { detail: 1 });
    act(() => { fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /Flowchart/ })); });
    expect(panels()).not.toContain('Flowchart');
    choose('File', 'New…');
    const dialog = screen.getByRole('dialog', { name: 'New Chart' });
    expect(within(dialog).getAllByRole('option').map((o) => o.textContent)).toEqual(Object.values(PAGE_TEMPLATES).map((t) => t.label));
    expect(within(dialog).getAllByRole('listbox').map((l) => l.getAttribute('aria-label'))).toEqual(['Diagrams', 'Sequence', 'Charts']);
    act(() => { fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' })); });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(panels()).not.toContain('Flowchart');
    choose('File', 'New…');
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Create' })); });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(panels()).toEqual(expect.arrayContaining(['Flowchart', 'Containers']));
  });

  it('opens the Sequence panel on a new sequence chart', () => {
    mount();
    const toolbars = () => [...document.querySelectorAll('[role="toolbar"]')].map((t) => t.getAttribute('aria-label'));
    expect(toolbars()).not.toContain('Sequence tools');
    choose('File', 'New…');
    const dialog = screen.getByRole('dialog', { name: 'New Chart' });
    act(() => { fireEvent.click(within(within(dialog).getByRole('listbox', { name: 'Sequence' })).getByRole('option', { name: 'Sequence' })); });
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Create' })); });
    expect(toolbars()).toContain('Sequence tools');
  });

  it('starts a chart from a chart template, and adds a sequence page beside it from Page › Add Page…', () => {
    mount();
    const exportable = (format: string) => {
      act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'File' })); });
      const exp = [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find((el) => el.textContent?.startsWith('Export'))!;
      act(() => { fireEvent.click(exp); });
      const row = [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find((el) => el.textContent?.startsWith(`As ${format}`));
      act(() => { fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }); });
      return row!.getAttribute('aria-disabled') !== 'true';
    };
    expect(exportable('Graphviz DOT')).toBe(true);
    choose('File', 'New…');
    act(() => { fireEvent.click(within(screen.getByRole('dialog', { name: 'New Chart' })).getByRole('option', { name: 'Pie' })); });
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Create' })); });
    expect(exportable('Graphviz DOT')).toBe(false);
    expect(exportable('Mermaid')).toBe(true);
    choose('Page', 'Add Page');
    const dialog = screen.getByRole('dialog', { name: 'Add Page' });
    act(() => { fireEvent.click(within(dialog).getByRole('option', { name: 'Sequence' })); });
    act(() => { fireEvent.click(within(dialog).getByRole('button', { name: 'Add' })); });
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toHaveLength(2);
    choose('Edit', 'Undo');
    expect(screen.getAllByRole('tab')).toHaveLength(1);
  });

  it("offers Arrange › Auto layout, off for a flowchart, which has no layout", () => {
    mount();
    act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'Arrange' })); });
    const row = [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')]
      .find((el) => el.textContent?.startsWith('Auto layout'));
    expect(row?.getAttribute('aria-disabled')).toBe('true');
  });

  it('turns Arrange › Auto layout on for an org chart with shapes to move, and off once it has moved them', () => {
    const file = emptyChart(ORG_CHART_TYPE.id);
    const scene = createScene<ChartData, ChartLayer, ChartPose>({
      systemLayers: CHART_LAYERS, registry: CHART_REGISTRY, initial: file.specs, doc: file.doc,
    });
    for (const id of ['a', 'b']) {
      scene.add({
        id: asNodeId(id), kind: 'mark', layer: 'shapes', parent: asNodeId('page-1'), pose: { x: 300, y: 300, width: 100, height: 60 },
        data: { diagram: { outline: 'rect' }, fill: { paint: { color: '#ffffff' } } },
      });
    }
    localStorage.setItem(CHART_SCENE_KEY, chartToJson(scene));
    mount();
    const row = () => {
      act(() => { fireEvent.click(within(screen.getByRole('menubar')).getByRole('menuitem', { name: 'Arrange' })); });
      return [...screen.getAllByRole('menu').at(-1)!.querySelectorAll<HTMLElement>('[role^="menuitem"]')]
        .find((el) => el.textContent?.startsWith('Auto layout'))!;
    };
    const on = row();
    expect(on.getAttribute('aria-disabled')).not.toBe('true');
    act(() => { fireEvent.click(on); });
    expect(row().getAttribute('aria-disabled')).toBe('true');
  });

  it("adds a page of the chart's own type from the page tabs' add button, its shapes shown again", () => {
    mount();
    choose('File', 'New…');
    act(() => { fireEvent.click(within(screen.getByRole('dialog', { name: 'New Chart' })).getByRole('option', { name: /Flowchart/ })); });
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Create' })); });
    const panels = () => [...document.querySelectorAll('[role="toolbar"]')].map((t) => t.getAttribute('aria-label')).filter((n) => n !== null);
    fireEvent.click(screen.getByRole('button', { name: /More shapes/ }), { detail: 1 });
    act(() => { fireEvent.click(screen.getByRole('menuitemcheckbox', { name: /Flowchart/ })); });
    expect(panels()).not.toContain('Flowchart');
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Add page' })); });
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    expect(panels()).toContain('Flowchart');
    choose('Edit', 'Undo');
    expect(screen.getAllByRole('tab')).toHaveLength(1);
    expect(panels()).not.toContain('Flowchart');
  });

  it('opens Page Setup on a page from the Page menu', () => {
    mount();
    choose('Page', 'Page Setup');
    expect(screen.getByRole('dialog', { name: /Page Setup: Page 1/ })).toBeTruthy();
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Cancel' })); });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('forgets Page Setup\'s page when the page goes, so bringing it back does not reopen the dialog', () => {
    mount();
    act(() => { fireEvent.click(screen.getByRole('button', { name: 'Add page' })); });
    choose('Page', 'Page Setup');
    expect(screen.getByRole('dialog', { name: /Page Setup: Page 2/ })).toBeTruthy();
    act(() => { fireEvent.keyDown(window, { key: 'z', ctrlKey: true }); });
    expect(screen.getAllByRole('tab', { hidden: true })).toHaveLength(1);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => { fireEvent.keyDown(window, { key: 'z', ctrlKey: true, shiftKey: true }); });
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('says the chart is not being kept when the browser refuses to store it', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    try {
      mount();
      await waitFor(() => expect(screen.getByText('This chart is not being kept in the browser')).toBeTruthy());
    } finally {
      setItem.mockRestore();
    }
  });

  it('shows a toast raised in pipeline mode while pipeline mode is on', () => {
    mount();
    choose('Mode', 'Pipeline');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    act(() => { reportFailure('Could not read the image')(new Error('decode failed')); });
    expect(screen.getByText('Could not read the image')).toBeTruthy();
  });
});
