import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { ActionsProvider, createScene, type Action } from '@weasel-js/core';
import { createMeasurements } from '@weasel-js/measure';
import { FILLET_CONTROLS_PROMPT, type FilletControlsSelection } from '@weasel-js/path-tools';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';
import { ContextMenuHost } from '@weasel-js/ui/components/Menu';
import { CommandBar } from '../CommandBar';
import { ANNOTATION_LAYER, DRAW_LAYERS, type WeaselDrawData, type WeaselDrawLayer, type WeaselDrawPose } from '../drawDocument';
import { drawPrefs } from '../prefs';
import { RightSidebar } from '../RightSidebar';
import { renderWithIcons } from '../testIcons';
import { SurfaceHostContext } from './hostContext';
import { StripDock } from './StripSurfaces';
import type { SidebarHost } from './types';
import { ActivePaintsProvider, useSelection } from '@weasel-js/editing';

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

const ACTIONS: Action[] = [
  { id: 'copy', label: 'Copy', group: 'clipboard', invoker: { timing: 'immediate', run: () => {} } },
  { id: 'paste', label: 'Paste', group: 'clipboard', invoker: { timing: 'immediate', run: () => {} } },
];

const setFilename = vi.fn();
const setPaperSize = vi.fn();

const NO_FILLETS: FilletControlsSelection = { editingId: () => null, selectedAnchors: () => new Set(), subscribe: () => () => {} };

function App({ docSelected = false, paperSize = 'a4' }: { docSelected?: boolean; paperSize?: SidebarHost['paperSize'] }) {
  const [scene] = useState(() => createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({ systemLayers: DRAW_LAYERS }));
  const selection = useSelection({ mode: 'multiple', scene });
  const [measurements] = useState(() => createMeasurements({ layer: ANNOTATION_LAYER }));
  const [simplifyTolerance, setSimplifyTolerance] = useState(1);
  const host: SidebarHost = {
    scene, selection, measurements, filename: 'drawing', setFilename, backgroundColor: '#ffffff',
    setBackgroundColor: () => {}, paperSize, setPaperSize, docSelected, setDocSelected: () => {},
    filletSelection: NO_FILLETS, simplifyTolerance, setSimplifyTolerance,
  };
  return (
    <ActionsProvider>
      <ActivePaintsProvider>
        <SurfaceHostContext.Provider value={host}>
          <RegisterActions actions={ACTIONS} />
          <div data-testid="strip"><CommandBar /><StripDock /></div>
          <div data-testid="sidebar"><RightSidebar /></div>
          <ContextMenuHost />
        </SurfaceHostContext.Provider>
      </ActivePaintsProvider>
    </ActionsProvider>
  );
}

const strip = () => within(screen.getByTestId('strip'));
const sidebar = () => within(screen.getByTestId('sidebar'));
const click = (el: Element) => act(() => { fireEvent.click(el); });
const surfaces = (patch: object) => drawPrefs().set('ui.surfaces', { ...drawPrefs().get('ui.surfaces'), ...patch });

beforeEach(() => drawPrefs().reset());
afterEach(cleanup);

describe('a command-row asset', () => {
  it('draws in the command row, and moves to a menu button and to a panel from its context menu', () => {
    renderWithIcons(<App />);
    const bar = strip().getByRole('toolbar', { name: 'clipboard actions' });
    act(() => { fireEvent.contextMenu(within(bar).getByRole('button', { name: 'Copy' })); });
    click(screen.getByRole('menuitem', { name: 'Show as menu' }));

    expect(strip().queryByRole('toolbar', { name: 'clipboard actions' })).toBeNull();
    click(strip().getByRole('button', { name: 'Clipboard' }));
    click(screen.getByRole('menuitem', { name: 'Show as panel' }));

    expect(sidebar().getByRole('button', { name: 'Clipboard', expanded: true })).toBeDefined();
    expect(sidebar().getByRole('button', { name: 'Copy' })).toBeDefined();
  });

  it('draws its bar in the stored order, as its menu and panel do', () => {
    surfaces({ clipboard: { order: { actions: ['paste', 'copy'] } } });
    renderWithIcons(<App />);
    const bar = strip().getByRole('toolbar', { name: 'clipboard actions' });
    expect(within(bar).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual(['Paste', 'Copy']);
  });
});

describe('the Properties asset', () => {
  it('shows the selection while no document row is picked', () => {
    renderWithIcons(<App />);
    expect(sidebar().getByRole('button', { name: 'Properties', expanded: true })).toBeDefined();
    expect(sidebar().getByText('No selection')).toBeDefined();
    expect(sidebar().queryByRole('textbox', { name: 'File' })).toBeNull();
  });

  it('shows and edits the document while its row is picked', () => {
    renderWithIcons(<App docSelected />);
    expect(sidebar().getByRole('button', { name: 'Document', expanded: true })).toBeDefined();
    expect(sidebar().queryByText('No selection')).toBeNull();
    const file = sidebar().getByRole('textbox', { name: 'File' });
    expect(file).toHaveValue('drawing');
    expect(file).toHaveAttribute('placeholder', 'untitled.svg');
    act(() => {
      fireEvent.change(file, { target: { value: 'poster' } });
      fireEvent.blur(file);
    });
    expect(setFilename).toHaveBeenCalledWith('poster');
  });

  it('shows the paper size of the shown page', () => {
    renderWithIcons(<App docSelected />);
    expect(sidebar().getByRole('button', { name: /^(?!Reset ).*Paper/ }).textContent).toContain('A4');
  });

  it('shows Custom for a page of none of the paper sizes, and offers it only to show', () => {
    renderWithIcons(<App docSelected paperSize={null} />);
    const paper = sidebar().getByRole('button', { name: /^(?!Reset ).*Paper/ });
    expect(paper.textContent).toContain('Custom');
    expect(paper.textContent).not.toContain('US Letter');
    click(paper);
    expect(screen.getByRole('option', { name: 'Custom' })).toHaveAttribute('aria-disabled', 'true');
    click(screen.getByRole('option', { name: 'Legal' }));
    expect(setPaperSize).toHaveBeenCalledWith('legal');
  });
});

describe('the Colors, Layers, and History assets', () => {
  it.each(['Colors', 'Layers', 'History'])('draw %s as a toolbar button opening what the panel shows', (name) => {
    surfaces({ properties: { hidden: true }, [name.toLowerCase()]: { surface: 'bar' } });
    renderWithIcons(<App />);
    expect(sidebar().queryByRole('button', { name, expanded: true })).toBeNull();
    const bar = strip().getByRole('toolbar', { name });
    expect(within(bar).getByRole('button', { name })).toBeDefined();
  });

  it('draw the palette in its panel', () => {
    surfaces({ properties: { hidden: true } });
    renderWithIcons(<App />);
    expect(sidebar().getByRole('button', { name: 'Colors', expanded: true })).toBeDefined();
    expect(sidebar().getAllByLabelText(/Palette/).length).toBeGreaterThan(0);
  });
});

describe('the Simplify and Offset and Fillet assets', () => {
  const popover = async (name: string) => {
    click(strip().getByRole('button', { name }));
    return within(await screen.findByRole('dialog', { name }));
  };

  it('draw in the command row as buttons opening their controls', async () => {
    renderWithIcons(<App />);
    expect((await popover('Simplify')).getByRole('slider', { name: 'Simplify tolerance' })).toBeDefined();
    cleanup();
    renderWithIcons(<App />);
    expect((await popover('Offset')).getByRole('slider', { name: 'Offset distance' })).toBeDefined();
    cleanup();
    renderWithIcons(<App />);
    expect((await popover('Fillet')).getByText(FILLET_CONTROLS_PROMPT)).toBeDefined();
  });

  it('keep the Simplify tolerance when Simplify moves to a panel', async () => {
    renderWithIcons(<App />);
    const simplify = await popover('Simplify');
    act(() => { fireEvent.keyDown(simplify.getByRole('slider', { name: 'Simplify tolerance' }), { key: 'ArrowRight' }); });
    act(() => { fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' }); });
    act(() => { fireEvent.contextMenu(strip().getByRole('button', { name: 'Simplify' })); });
    click(screen.getByRole('menuitem', { name: 'Show as panel' }));

    expect(strip().queryByRole('button', { name: 'Simplify' })).toBeNull();
    expect(sidebar().getByRole('button', { name: 'Simplify and Offset', expanded: true })).toBeDefined();
    expect(Number(sidebar().getByRole('slider', { name: 'Simplify tolerance' }).getAttribute('aria-valuenow'))).toBeCloseTo(1.1);
    expect(sidebar().getByRole('slider', { name: 'Offset distance' })).toBeDefined();
  });

  it("leave a control inside an open popover its own context menu, offering no surface switch", async () => {
    renderWithIcons(<App />);
    const simplify = await popover('Simplify');
    let shown = true;
    act(() => { shown = fireEvent.contextMenu(simplify.getByRole('slider', { name: 'Simplify tolerance' })); });
    expect(shown).toBe(true);
    expect(screen.queryByRole('menuitem', { name: 'Show as panel' })).toBeNull();
  });

  it('hand focus to a command-row asset\'s panel when it moves there from the row', () => {
    renderWithIcons(<App />);
    const simplify = strip().getByRole('button', { name: 'Simplify' });
    act(() => simplify.focus());
    act(() => { fireEvent.contextMenu(simplify); });
    click(screen.getByRole('menuitem', { name: 'Show as panel' }));
    expect(document.activeElement).toBe(sidebar().getByRole('button', { name: /Show Simplify and Offset as/ }));
  });

  it('draw Fillet in a panel', () => {
    surfaces({ fillets: { surface: 'panel' } });
    renderWithIcons(<App />);
    expect(strip().queryByRole('button', { name: 'Fillet' })).toBeNull();
    expect(sidebar().getByRole('button', { name: 'Fillet', expanded: true })).toBeDefined();
    expect(sidebar().getByText(FILLET_CONTROLS_PROMPT)).toBeDefined();
  });
});
