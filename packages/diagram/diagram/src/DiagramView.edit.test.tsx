import { act, cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DiagramView, type DiagramViewApi, type DiagramViewProps } from './DiagramView';
import { AUTO_POSE_DESCRIPTOR, createScene, effectivePose, type RectPose } from '@weasel-js/core';
import { withDiagramRegistry } from './edge';
import { endLabelIdOf } from './edgeLabel';
import { diagramScene, edgeIdOf, type DiagramData } from './fromData';

afterEach(() => { cleanup(); });

/** a and b side by side, c below b; `a -> b` runs straight along y = 20 from x = 100 to 300. */
const DATA: DiagramData = {
  nodes: [
    { id: 'a', lines: [], width: 100, height: 40, at: { x: 0, y: 0 } },
    { id: 'b', lines: [], width: 100, height: 40, at: { x: 300, y: 0 } },
    { id: 'c', lines: [], width: 100, height: 40, at: { x: 300, y: 200 } },
  ],
  edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }],
};
const SPECS = diagramScene(DATA, { layout: 'none' });
const AB = edgeIdOf(DATA.edges[0]!);
const IDENTITY = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function mount(extra: Partial<DiagramViewProps>) {
  const api = createRef<DiagramViewApi>();
  const { container, unmount } = render(
    <DiagramView ref={api} specs={SPECS} width={500} height={300} view={IDENTITY} onViewChange={() => {}} {...extra} />,
  );
  return { api, canvas: container.querySelector('canvas')!, unmount };
}

const pointer = (canvas: HTMLCanvasElement, type: string, x: number, y: number) =>
  canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0, buttons: 1 }));

const click = (canvas: HTMLCanvasElement, x: number, y: number, mod = false) => act(() => {
  for (const type of ['pointerdown', 'pointerup']) {
    canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0, buttons: 1, ctrlKey: mod }));
  }
});

describe('DiagramView editing', () => {
  it('reports a delete as data ids and leaves the scene alone', async () => {
    const onDelete = vi.fn();
    const onSelectionChange = vi.fn();
    const { canvas } = mount({ onDelete, onSelectionChange });
    click(canvas, 50, 20);
    expect(onSelectionChange).toHaveBeenLastCalledWith('a', ['a']);
    await act(async () => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', code: 'Delete', bubbles: true, cancelable: true }));
      document.body.dispatchEvent(new KeyboardEvent('keyup', { key: 'Delete', code: 'Delete', bubbles: true }));
    });
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith({ nodes: ['a'], edges: [AB] });
    onSelectionChange.mockClear();
    click(canvas, 50, 20);
    expect(onSelectionChange).toHaveBeenLastCalledWith('a', ['a']);
  });

  it('picks only the edges a pickEdges function answers for', () => {
    const onSelectionChange = vi.fn();
    const { canvas } = mount({ onReconnect: () => {}, onSelectionChange, pickEdges: (id) => id !== AB });
    click(canvas, 200, 20);
    expect(onSelectionChange).toHaveBeenLastCalledWith(null, []);
    click(canvas, 350, 120);
    expect(onSelectionChange).toHaveBeenLastCalledWith(edgeIdOf(DATA.edges[1]!), [edgeIdOf(DATA.edges[1]!)]);
  });

  it('lets an edge be picked, and reports a drag of its end onto another shape', () => {
    const onReconnect = vi.fn();
    const onSelectionChange = vi.fn();
    const { canvas } = mount({ onReconnect, onSelectionChange, connectBodies: true });
    click(canvas, 200, 20);
    expect(onSelectionChange).toHaveBeenLastCalledWith(AB, [AB]);
    const dragEndToC = () => act(() => {
      pointer(canvas, 'pointerdown', 300, 20);
      pointer(canvas, 'pointermove', 320, 100);
      pointer(canvas, 'pointermove', 350, 220);
      pointer(canvas, 'pointerup', 350, 220);
    });
    dragEndToC();
    expect(onReconnect).toHaveBeenCalledWith({ edge: AB, end: 'to', node: 'c' });
    // Reported, not written: the end is still on b, so its handle is still there to drag.
    dragEndToC();
    expect(onReconnect).toHaveBeenCalledTimes(2);
    expect(onReconnect).toHaveBeenLastCalledWith({ edge: AB, end: 'to', node: 'c' });
  });

  it('reports a connect onto a body as an edge with no port at that end', () => {
    const onConnect = vi.fn();
    const { canvas } = mount({ onConnect, connectBodies: true });
    act(() => {
      pointer(canvas, 'pointerdown', 100, 20);
      pointer(canvas, 'pointermove', 200, 120);
      pointer(canvas, 'pointermove', 350, 220);
      pointer(canvas, 'pointerup', 350, 220);
    });
    expect(onConnect).toHaveBeenCalledWith({ from: 'a', fromPort: expect.any(String), to: 'c' });
  });

  it('reports a connect with the router its preview drew with', () => {
    const onConnect = vi.fn();
    const { canvas } = mount({ onConnect, connectBodies: true, portOptions: { router: 'orthogonal' } });
    act(() => {
      pointer(canvas, 'pointerdown', 100, 20);
      pointer(canvas, 'pointermove', 200, 120);
      pointer(canvas, 'pointermove', 350, 220);
      pointer(canvas, 'pointerup', 350, 220);
    });
    expect(onConnect).toHaveBeenCalledWith({ from: 'a', fromPort: expect.any(String), to: 'c', router: 'orthogonal' });
  });

  it('takes only a router a data edge can name, and reports none for any other', () => {
    const onConnect = vi.fn();
    // @ts-expect-error a misspelled router
    const portOptions: DiagramViewProps['portOptions'] = { router: 'ortogonal' };
    const { canvas } = mount({ onConnect, connectBodies: true, portOptions });
    act(() => {
      pointer(canvas, 'pointerdown', 100, 20);
      pointer(canvas, 'pointermove', 350, 220);
      pointer(canvas, 'pointerup', 350, 220);
    });
    expect(onConnect).toHaveBeenCalledWith({ from: 'a', fromPort: expect.any(String), to: 'c' });
  });

  it('reports a double-click on an edge for its label', () => {
    const onEditLabel = vi.fn();
    const { canvas } = mount({ onEditLabel });
    click(canvas, 200, 20);
    click(canvas, 200, 20);
    expect(onEditLabel).toHaveBeenCalledWith(AB);
  });

  it('reports which end label a double-click lands on', () => {
    const data: DiagramData = { ...DATA, edges: [{ from: 'a', to: 'b', endLabels: { to: '0..*' } }] };
    const ab = edgeIdOf(data.edges[0]!);
    const specs = diagramScene(data, { layout: 'none' });
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial: specs as never, registry: withDiagramRegistry() });
    const box = AUTO_POSE_DESCRIPTOR.getBounds(effectivePose(scene as never, scene.get(endLabelIdOf(ab, 'to') as never)! as never));
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const onEditLabel = vi.fn();
    const { canvas } = mount({ specs, onEditLabel });
    click(canvas, at.x, at.y);
    click(canvas, at.x, at.y);
    expect(onEditLabel).toHaveBeenCalledWith(ab, 'to');
  });

  it.each([['alone', {}], ['with label dragging', { onMoveLabel: () => {} }]])('reports a double-click on a label clear of its edge once, %s', (_, extra) => {
    const data: DiagramData = { ...DATA, edges: [{ id: 'ab', from: 'a', to: 'b', label: 'far', labelPlacement: { at: 'mid', offset: -60 } }] };
    const specs = diagramScene(data, { layout: 'none' });
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], initial: specs as never, registry: withDiagramRegistry() });
    const box = AUTO_POSE_DESCRIPTOR.getBounds(effectivePose(scene as never, scene.get('ab/label' as never)! as never));
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    expect(at.y).toBeGreaterThan(60);
    const onEditLabel = vi.fn();
    const { canvas } = mount({ specs, onEditLabel, ...extra });
    click(canvas, at.x, at.y);
    click(canvas, at.x, at.y);
    expect(onEditLabel.mock.calls).toEqual([['ab']]);
    for (const [x, y] of [[150, 200], [50, 20]] as const) {
      click(canvas, x, y);
      click(canvas, x, y);
    }
    expect(onEditLabel).toHaveBeenCalledTimes(1);
  });

  it('maps client points to world points through the view', () => {
    const { api } = mount({ view: { x: 50, y: 20, scale: { x: 2, y: 2 } } });
    expect(api.current!.worldAt(0, 0)).toEqual({ x: 50, y: 20 });
    expect(api.current!.worldAt(50, 20)).toEqual({ x: 75, y: 30 });
  });

  it('answers no world point once the canvas is gone', () => {
    const { api, unmount } = mount({ view: { x: 50, y: 20, scale: { x: 2, y: 2 } } });
    const held = api.current!;
    unmount();
    expect(held.worldAt(10, 10)).toBeNull();
  });

  it('picks one at a time, Shift or not, by default', () => {
    const onSelectionChange = vi.fn();
    const { canvas } = mount({ onSelectionChange });
    click(canvas, 50, 20);
    click(canvas, 350, 20, true);
    expect(onSelectionChange).toHaveBeenLastCalledWith('b', ['b']);
  });

  it('adds to what is picked on Ctrl-click (Cmd on a Mac) under selectionMode multiple, and takes a picked one out', () => {
    const onSelectionChange = vi.fn();
    const { canvas } = mount({ onSelectionChange, selectionMode: 'multiple' });
    click(canvas, 50, 20);
    click(canvas, 350, 20, true);
    expect(onSelectionChange).toHaveBeenLastCalledWith('b', ['a', 'b']);
    click(canvas, 350, 220, true);
    expect(onSelectionChange).toHaveBeenLastCalledWith('c', ['a', 'b', 'c']);
    click(canvas, 350, 20, true);
    expect(onSelectionChange).toHaveBeenLastCalledWith('c', ['a', 'c']);
    click(canvas, 350, 20);
    expect(onSelectionChange).toHaveBeenLastCalledWith('b', ['b']);
  });

  it('keeps a pick of several when handed back its latest id, and takes a set as selected', () => {
    const onSelectionChange = vi.fn();
    const { canvas, rerender } = mountControlled({ onSelectionChange, selectionMode: 'multiple' }, null);
    click(canvas, 50, 20);
    click(canvas, 350, 20, true);
    rerender('b');
    click(canvas, 350, 220, true);
    expect(onSelectionChange).toHaveBeenLastCalledWith('c', ['a', 'b', 'c']);
    rerender(['a', 'c']);
    click(canvas, 50, 20, true);
    expect(onSelectionChange).toHaveBeenLastCalledWith('c', ['c']);
  });
});

function mountControlled(extra: Partial<DiagramViewProps>, selection: DiagramViewProps['selection']) {
  const view = (s: DiagramViewProps['selection']) => (
    <DiagramView specs={SPECS} width={500} height={300} view={IDENTITY} onViewChange={() => {}} {...extra} selection={s} />
  );
  const out = render(view(selection));
  return { canvas: out.container.querySelector('canvas')!, rerender: (s: DiagramViewProps['selection']) => out.rerender(view(s)) };
}
