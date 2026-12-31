import { describe, expect, it, beforeAll, beforeEach } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { solid } from '@weasel-js/paint';
import { asNodeId, createScene } from '@weasel-js/core';
import { rectPath } from '@weasel-js/geom';
import type { Action, SelectionApi } from '@weasel-js/routing';
import { createMeasurements, MEASURE_ACTION_IDS, measureNode, type Measurements } from '@weasel-js/measure';
import { useMenus, ActionsProvider } from '@weasel-js/routing/react';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';
import { ContextMenuHost } from '@weasel-js/ui/components/Menu';
import { DRAW_MENUS } from './menus';
import { ANNOTATION_LAYER, DRAW_LAYERS, type WeaselDrawData, type WeaselDrawLayer, type WeaselDrawPose } from './drawDocument';
import { useState } from 'react';
import { backgroundRowIdIn, LayersContent, layerSwatch } from './LayersPanel';
import { drawPrefs } from './prefs';
import { renderWithIcons } from './testIcons';
import { useSelection } from '@weasel-js/editing';

// jsdom can leave `window.localStorage` undefined; the prefs store needs one.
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

function makeScene() {
  const scene = createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({ systemLayers: DRAW_LAYERS });
  scene.add({
    id: asNodeId('box'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 },
    data: { path: rectPath(0, 0, 10, 10), fill: { paint: solid('#ff0000') }, label: 'Box' },
  });
  scene.add(measureNode(asNodeId('m1'), ANNOTATION_LAYER, { x: 0, y: 0 }, { x: 30, y: 40 }) as never);
  return scene;
}

function Host({ scene }: { scene: ReturnType<typeof makeScene> }) {
  const selection = useSelection({ mode: 'multiple', scene });
  const measurements = useState(() => createMeasurements({ layer: ANNOTATION_LAYER }))[0];
  return (
    <LayersContent
      scene={scene}
      selection={selection}
      measurements={measurements}
      backgroundColor="#ffffff"
      docSelected={false}
      setDocSelected={() => {}}
    />
  );
}

describe('LayersPanel — annotations toggle', () => {
  beforeEach(() => {
    drawPrefs().reset();
    window.localStorage.clear();
  });

  it('is off by default: the measurements are not listed', () => {
    renderWithIcons(<Host scene={makeScene()} />);
    expect(drawPrefs().get('ui.showAnnotations')).toBe(false);
    expect(screen.getByRole('checkbox', { name: 'Show annotations' })).not.toBeChecked();
    expect(screen.queryByText('Measurements')).toBeNull();
    expect(screen.queryByText('Not printed')).toBeNull();
    expect(screen.getByText('Box')).toBeTruthy();
  });

  it('lists the annotation layer and each measurement, marked not printed, once on', () => {
    renderWithIcons(<Host scene={makeScene()} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show annotations' }));
    expect(drawPrefs().get('ui.showAnnotations')).toBe(true);
    expect(screen.getByText('Measurements')).toBeTruthy();
    expect(screen.getByText('Measurement 50.0')).toBeTruthy();
    expect(screen.getAllByText('Not printed')).toHaveLength(2);
  });

  it('removes a measurement from its row, and leaves them out again once off', () => {
    const scene = makeScene();
    renderWithIcons(<Host scene={scene} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show annotations' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Measurement 50.0' }));
    expect(scene.get(asNodeId('m1'))).toBeUndefined();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show annotations' }));
    expect(screen.queryByText('Measurements')).toBeNull();
  });
});

describe('LayersPanel — one row at a time', () => {
  beforeEach(() => {
    drawPrefs().reset();
    window.localStorage.clear();
  });

  it('renames a measurement into its data.label', () => {
    const scene = makeScene();
    renderWithIcons(<Host scene={scene} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show annotations' }));
    fireEvent.doubleClick(screen.getByText('Measurement 50.0'));
    const field = screen.getByLabelText('Rename Measurement 50.0');
    fireEvent.change(field, { target: { value: 'Gap' } });
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(scene.get(asNodeId('m1'))!.data.label).toBe('Gap');
    scene.undo();
    expect(scene.get(asNodeId('m1'))!.data.label).toBeUndefined();
  });

  it('hides and locks one measurement, and one shape, from its row', () => {
    const scene = makeScene();
    renderWithIcons(<Host scene={scene} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show annotations' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show Measurement 50.0' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lock Measurement 50.0' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lock Box' }));
    expect(scene.get(asNodeId('m1'))).toMatchObject({ hidden: true, locked: true });
    expect(scene.get(asNodeId('box'))!.locked).toBe(true);
    expect(scene.layers.find((l) => l.id === ANNOTATION_LAYER)).toMatchObject({ visible: true, locked: false });
  });

  it('locks the annotation layer from its own row', () => {
    const scene = makeScene();
    renderWithIcons(<Host scene={scene} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show annotations' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lock Measurements' }));
    expect(scene.layers.find((l) => l.id === ANNOTATION_LAYER)!.locked).toBe(true);
  });

  it('gives the Background row no lock, rename, or visibility', () => {
    renderWithIcons(<Host scene={makeScene()} />);
    expect(screen.queryByRole('button', { name: 'Lock Background' })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: 'Show Background' })).toBeNull();
    fireEvent.doubleClick(screen.getByText('Background'));
    expect(screen.queryByLabelText('Rename Background')).toBeNull();
  });
});

describe('LayersPanel — row names', () => {
  beforeEach(() => {
    drawPrefs().reset();
    window.localStorage.clear();
  });

  it('names a node whose text or label is blank by its id, not by the blank', () => {
    const scene = makeScene();
    scene.add({ id: asNodeId('note-1'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 }, data: { text: '' } });
    scene.add({ id: asNodeId('note-2'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 }, data: { text: ' \n', label: '' } });
    renderWithIcons(<Host scene={scene} />);
    expect(screen.getByText('note-1')).toBeTruthy();
    expect(screen.getByText('note-2')).toBeTruthy();
  });
});

describe('LayersPanel — path-effect rows', () => {
  beforeEach(() => {
    drawPrefs().reset();
    window.localStorage.clear();
  });

  it('names an unlabeled effect node by its effect, not its id, and a label still wins', () => {
    const scene = makeScene();
    scene.add({
      id: asNodeId('fx-1'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 },
      data: { pathEffect: { kind: 'textAlong' } as never },
    });
    scene.add({
      id: asNodeId('fx-2'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 },
      data: { pathEffect: { kind: 'tween' } as never, label: 'Fade' },
    });
    renderWithIcons(<Host scene={scene} />);
    expect(screen.getByText('Text Along Path')).toBeTruthy();
    expect(screen.queryByText('fx-1')).toBeNull();
    expect(screen.getByText('Fade')).toBeTruthy();
  });
});

describe('layerSwatch', () => {
  it('shows no chip for a node that paints no fill, text included', () => {
    expect(layerSwatch({ text: 'hi' } as WeaselDrawData)).toBeUndefined();
    expect(layerSwatch({ path: rectPath(0, 0, 1, 1), fill: {} } as WeaselDrawData)).toBeUndefined();
    expect(layerSwatch({ text: 'hi', fill: { paint: solid('#123456') } } as WeaselDrawData)).toBe('#123456');
  });
});

describe('backgroundRowIdIn', () => {
  it('names the Background row apart from a node holding its usual id', () => {
    const scene = makeScene();
    expect(backgroundRowIdIn(scene)).toBe('__background__');
    scene.add({
      id: asNodeId('__background__'), kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 },
      data: { path: rectPath(0, 0, 10, 10) },
    });
    expect(backgroundRowIdIn(scene)).toBe('__background__1');
  });
});

describe('LayersPanel — Background row', () => {
  beforeEach(() => {
    drawPrefs().reset();
    window.localStorage.clear();
  });

  function DocHost({ scene, measurements }: { scene: ReturnType<typeof makeScene>; measurements: Measurements }) {
    const selection = useSelection({ mode: 'multiple', scene });
    const [docSelected, setDocSelected] = useState(false);
    return (
      <LayersContent
        scene={scene}
        selection={selection}
        measurements={measurements}
        backgroundColor="#ffffff"
        docSelected={docSelected}
        setDocSelected={setDocSelected}
      />
    );
  }

  it('drops a picked measurement when Background is selected', () => {
    drawPrefs().set('ui.showAnnotations', true);
    const measurements = createMeasurements({ layer: ANNOTATION_LAYER });
    renderWithIcons(<DocHost scene={makeScene()} measurements={measurements} />);
    fireEvent.click(screen.getByText('Measurement 50.0'));
    expect(measurements.picked.get()).toBe('m1');
    fireEvent.click(screen.getByText('Background'));
    expect(measurements.picked.get()).toBeNull();
    const row = (label: string) => screen.getByText(label).closest('[role="row"], [role="treeitem"]');
    expect(row('Background')).toHaveAttribute('aria-selected', 'true');
    expect(row('Measurement 50.0')).toHaveAttribute('aria-selected', 'false');
  });
});

describe('LayersPanel — row menus', () => {
  beforeEach(() => {
    drawPrefs().reset();
    window.localStorage.clear();
    drawPrefs().set('ui.showAnnotations', true);
  });

  const ran: unknown[] = [];
  const stub = (id: string, label: string): Action =>
    ({ id, label, invoker: { timing: 'immediate', run: (_deps, params) => { ran.push({ id, params }); } } });
  const ACTIONS = [stub(MEASURE_ACTION_IDS.delete, 'Delete Measurement'), stub('delete', 'Delete'), stub('clipboard.copy', 'Copy')];

  function MenuHost({ scene, selected }: { scene: ReturnType<typeof makeScene>; selected: SelectionApi[] }) {
    const selection = useSelection({ mode: 'multiple', scene });
    selected[0] = selection;
    const [measurements] = useState(() => createMeasurements({ layer: ANNOTATION_LAYER }));
    useMenus(DRAW_MENUS);
    return (
      <>
        <RegisterActions actions={ACTIONS} />
        <LayersContent
          scene={scene}
          selection={selection}
          measurements={measurements}
          backgroundColor="#ffffff"
          docSelected={false}
          setDocSelected={() => {}}
        />
        <ContextMenuHost />
      </>
    );
  }

  function mount(scene = makeScene()) {
    const selected: SelectionApi[] = [];
    renderWithIcons(<ActionsProvider><MenuHost scene={scene} selected={selected} /></ActionsProvider>);
    act(() => selected[0]!.set([asNodeId('box')]));
    return selected[0]!;
  }

  const items = () => screen.queryAllByRole('menuitem').map((el) => el.textContent);

  it("opens a measurement row's own menu, acting on that measurement and leaving the selection alone", () => {
    ran.length = 0;
    const selection = mount();
    act(() => { fireEvent.contextMenu(screen.getByText('Measurement 50.0')); });
    expect(items()).toEqual(['Delete Measurement']);
    act(() => { fireEvent.click(screen.getByRole('menuitem', { name: 'Delete Measurement' })); });
    expect(ran).toEqual([{ id: MEASURE_ACTION_IDS.delete, params: expect.objectContaining({ id: 'm1' }) }]);
    expect(selection.get()).toEqual(['box']);
  });

  it('names a hidden measurement for its row menu, not the newest shown one', () => {
    ran.length = 0;
    const scene = makeScene();
    scene.add(measureNode(asNodeId('m2'), ANNOTATION_LAYER, { x: 0, y: 0 }, { x: 60, y: 80 }) as never);
    scene.setHidden(asNodeId('m1'), true);
    mount(scene);
    act(() => { fireEvent.contextMenu(screen.getByText('Measurement 50.0')); });
    act(() => { fireEvent.click(screen.getByRole('menuitem', { name: 'Delete Measurement' })); });
    expect(ran).toEqual([{ id: MEASURE_ACTION_IDS.delete, params: expect.objectContaining({ id: 'm1' }) }]);
  });

  it("gives the Measurements layer's row no menu and leaves the selection alone", () => {
    const selection = mount();
    act(() => { fireEvent.contextMenu(screen.getByText('Measurements')); });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(selection.get()).toEqual(['box']);
  });

  it("still opens the selection's menu on a content row", () => {
    mount();
    act(() => { fireEvent.contextMenu(screen.getByText('Box')); });
    expect(items()).toContain('Copy');
    expect(items()).not.toContain('Delete Measurement');
  });
});
