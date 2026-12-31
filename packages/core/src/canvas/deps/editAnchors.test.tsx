import { describe, it, expect, vi } from 'vitest';
import { render, act } from '@testing-library/react';
import { DepRegistryProvider, useDepRegistry, useDepSource, type DepRegistry } from '@weasel-js/routing/react';
import { createKitSettingsStore, type KitSettingsStore } from '@weasel-js/react';
import { useEditAnchorsDepSource } from './editAnchors';
import type { Scene, NodeId } from 'core/scene/types';
import type { SelectionApi } from '@weasel-js/routing';
import { createPathEditState } from 'domains/paths/pathEditState';
import { createScene } from 'core/scene/scene';
import type { RectPose } from 'core/scene/types';
import { viewerSelection } from 'core/selection/viewerSelection';
import { PathBuilder } from '@weasel-js/geom';
import { useSceneCanvasPathEdit } from '../SceneCanvas/useSceneCanvasPathEdit';

function Capture({ onR }: { onR: (r: DepRegistry) => void }) {
  const r = useDepRegistry();
  onR(r);
  return null;
}

describe('useEditAnchorsDepSource', () => {
  it('selects marks from document data and drops a mark when undo removes its identity', () => {
    const scene = createScene<{ mark?: string }, 'default', RectPose>({ systemLayers: [{ id: 'default' }] });
    const id = scene.add({ kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} });
    scene.setSelection([id]);
    const selection = viewerSelection(scene);
    let reg!: DepRegistry;
    function Wire() {
      const { pathEditState } = useSceneCanvasPathEdit({
        scene, selection, host: undefined, opening: { id }, selectTool: undefined, getActiveMode: undefined,
        extensions: [{ id: 'marks', markIdentity: (node) => (node.data as { mark?: string }).mark }],
      });
      useEditAnchorsDepSource(scene, selection, { applyOps: () => {} }, pathEditState);
      return null;
    }
    render(<DepRegistryProvider><Wire /><Capture onR={(r) => { reg = r; }} /></DepRegistryProvider>);
    const dep = () => reg.get('editAnchors')!;
    act(() => {
      scene.update(id, { data: { mark: 'document' } });
      scene.overrides.set(id, { data: () => ({ mark: 'shown' }) });
      dep().setSelectedMark!({ owner: 'marks', index: 0 });
    });
    expect.soft(dep().selectedMark?.identity).toBe('document');
    act(() => {
      scene.overrides.clear(id);
      dep().setSelectedMark!({ owner: 'marks', index: 0 });
    });
    act(() => {
      scene.undo();
      scene.redo();
    });
    expect(dep().selectedMark).toBeNull();
  });

  it('editingId starts empty; setEditingId(id) drives it; getEditablePath reads', () => {
    const polyPath = {
      kind: 'polygon',
      commands: new Uint8Array([0, 1, 1]), // M L L
      coords: new Float32Array([0, 0, 10, 0, 10, 10]),
    };
    const updateMock = vi.fn();
    const nodes = new Map<string, any>([
      ['poly', { id: 'poly', kind: 'mark', pose: polyPath, data: null }],
    ]);
    const scene = {
      layers: [{ id: 'default' }],
      overrides: { read: () => undefined },
      renderOrder: () => ['poly'] as NodeId[],
      get: (id: NodeId) => nodes.get(id as string),
      update: updateMock,
    } as unknown as Scene<unknown, string, unknown>;
    const sel = { current: ['poly'] as NodeId[], set: () => {} } as unknown as SelectionApi;
    const applyOps = vi.fn((ops: { apply(a: unknown): void }[], _label?: string): boolean | void => {
      for (const op of ops) op.apply({ setPose: () => {} });
    });
    const adapter = { applyOps };
    let reg!: DepRegistry;
    function Wire() {
      useEditAnchorsDepSource(scene, sel, adapter);
      return null;
    }
    render(
      <DepRegistryProvider>
        <Wire />
        <Capture onR={(r) => { reg = r; }} />
      </DepRegistryProvider>,
    );
    let dep = (reg.get as any)('editAnchors');
    expect(dep.editingId).toBe('');

    // Activate edit mode.
    act(() => { dep.setEditingId('poly'); });
    dep = (reg.get as any)('editAnchors');
    expect(dep.editingId).toBe('poly');

    // Pose-as-polygon path: getEditablePath returns the node's pose.
    expect(dep.getEditablePath('poly')).toBe(polyPath);
    expect(dep.getStorageKind('poly')).toBe('pose');
    expect(dep.getNodeShape('poly')).toMatchObject({ pose: polyPath, data: null });

    // applyEdit routes through the adapter's applyOps.
    dep.applyEdit('poly', { ...polyPath }, 'Edit anchors');
    expect(applyOps).toHaveBeenCalledTimes(1);
    expect(applyOps.mock.calls[0][1]).toBe('Edit anchors');

    applyOps.mockReturnValueOnce(false);
    expect(dep.applyEdit('poly', { ...polyPath }, 'Refused edit')).toBe(false);

    // setEditingId(null) clears.
    act(() => { dep.setEditingId(null); });
    expect((reg.get as any)('editAnchors').editingId).toBe('');
  });

  it('holds the handle locks, starting from the default lock and telling the registry when they change', () => {
    const scene = {
      layers: [{ id: 'default' }],
      overrides: { read: () => undefined },
      renderOrder: () => [] as NodeId[],
      get: () => undefined,
      update: () => {},
    } as unknown as Scene<unknown, string, unknown>;
    const sel = { current: [] as NodeId[], set: () => {} } as unknown as SelectionApi;
    let lock: 'angle' | 'length' | null = 'length';
    let reg!: DepRegistry;
    function Wire() {
      useEditAnchorsDepSource(scene, sel, { applyOps: () => {} }, undefined, { editAnchors: { params: () => ({ handleLock: lock }) } });
      return null;
    }
    render(
      <DepRegistryProvider>
        <Wire />
        <Capture onR={(r) => { reg = r; }} />
      </DepRegistryProvider>,
    );
    const dep = () => (reg.get as any)('editAnchors');
    expect(dep().handleLocks).toEqual({ angle: false, length: true });
    lock = null;
    expect(dep().handleLocks).toEqual({ angle: false, length: false });

    const heard = vi.fn();
    reg.subscribe!(heard);
    act(() => { dep().setHandleLocks({ angle: true, length: false }); });
    expect(heard).toHaveBeenCalled();
    // Once set, the default no longer decides.
    lock = 'length';
    expect(dep().handleLocks).toEqual({ angle: true, length: false });
  });

  it('reads the handle locks live on a dep taken before they changed, as a drag holds the press\'s', () => {
    const scene = {
      layers: [{ id: 'default' }],
      overrides: { read: () => undefined },
      renderOrder: () => [] as NodeId[],
      get: () => undefined,
      update: () => {},
    } as unknown as Scene<unknown, string, unknown>;
    const sel = { current: [] as NodeId[], set: () => {} } as unknown as SelectionApi;
    let reg!: DepRegistry;
    function Wire() {
      useEditAnchorsDepSource(scene, sel, { applyOps: () => {} });
      return null;
    }
    render(
      <DepRegistryProvider>
        <Wire />
        <Capture onR={(r) => { reg = r; }} />
      </DepRegistryProvider>,
    );
    const atPress = (reg.get as any)('editAnchors');
    expect(atPress.handleLocks).toEqual({ angle: false, length: false });
    act(() => { atPress.setHandleLocks({ angle: true, length: false }); });
    expect(atPress.handleLocks).toEqual({ angle: true, length: false });
  });

  it('clears the effective editingId when the target leaves the selection', () => {
    const nodes = new Map<string, any>([
      ['poly', {
        id: 'poly',
        kind: 'mark',
        pose: { kind: 'polygon', commands: new Uint8Array(), coords: new Float32Array() },
        data: null,
      }],
    ]);
    const scene = {
      layers: [{ id: 'default' }],
      overrides: { read: () => undefined },
      renderOrder: () => ['poly'] as NodeId[],
      get: (id: NodeId) => nodes.get(id as string),
      update: () => {},
    } as unknown as Scene<unknown, string, unknown>;
    const sel = { current: ['poly'] as NodeId[], set: () => {} } as unknown as SelectionApi;
    let reg!: DepRegistry;
    function Wire() {
      useEditAnchorsDepSource(scene, sel, { applyOps: () => {} });
      return null;
    }
    render(
      <DepRegistryProvider>
        <Wire />
        <Capture onR={(r) => { reg = r; }} />
      </DepRegistryProvider>,
    );
    act(() => { (reg.get as any)('editAnchors').setEditingId('poly'); });
    expect((reg.get as any)('editAnchors').editingId).toBe('poly');
    // Drop selection — the dep should present an empty editingId on next read.
    (sel as unknown as { current: NodeId[] }).current = [] as NodeId[];
    expect((reg.get as any)('editAnchors').editingId).toBe('');
  });

  describe('anchorUnder', () => {
    /** Triangle (0,0)-(10,0)-(10,10) open for edit, under a view of scale `at.scale` and kit settings `at.kit`. */
    function openTriangle(at: { scale?: number; kit?: KitSettingsStore; parallax?: { pan: number; zoom: number } }) {
      const path = {
        kind: 'polygon',
        commands: new Uint8Array([0, 1, 1]),
        coords: new Float32Array([0, 0, 10, 0, 10, 10]),
      };
      const scene = {
        layers: [{ id: 'default', ...(at.parallax ? { parallax: at.parallax } : {}) }],
        overrides: { read: () => undefined },
        renderOrder: () => ['tri'] as NodeId[],
        get: (id: NodeId) => (id === 'tri' ? { id: 'tri', kind: 'mark', layer: 'default', pose: path, data: null } : undefined),
        update: () => {},
      } as unknown as Scene<unknown, string, unknown>;
      const sel = { current: ['tri'] as NodeId[], set: () => {} } as unknown as SelectionApi;
      let reg!: DepRegistry;
      function Wire() {
        useEditAnchorsDepSource(scene, sel, { applyOps: () => {} });
        useDepSource('view', () => (at.scale === undefined ? undefined : {
          get: () => ({ x: 0, y: 0, scale: { x: at.scale!, y: at.scale! } }),
        }) as never);
        useDepSource('kitSettings', () => at.kit as never);
        return null;
      }
      render(
        <DepRegistryProvider>
          <Wire />
          <Capture onR={(r) => { reg = r; }} />
        </DepRegistryProvider>,
      );
      act(() => { (reg.get as any)('editAnchors').setEditingId('tri'); });
      return { dep: () => (reg.get as any)('editAnchors') };
    }

    it('is the flat index of the anchor a click lands on, and -1 off every anchor', () => {
      const { dep } = openTriangle({});
      expect(dep().anchorUnder({ x: 10, y: 3 })).toBe(1);
      expect(dep().anchorUnder({ x: 9, y: 9 })).toBe(2);
      expect(dep().anchorUnder({ x: 50, y: 50 })).toBe(-1);
    });

    it('is -1 with no path open', () => {
      const { dep } = openTriangle({});
      act(() => { dep().setEditingId(null); });
      expect(dep().anchorUnder({ x: 10, y: 0 })).toBe(-1);
    });

    it('measures its reach in screen pixels: zoomed in, 5 world units (40 px) misses; zoomed out, 50 (5 px) hits', () => {
      expect(openTriangle({ scale: 8 }).dep().anchorUnder({ x: 15, y: 0 })).toBe(-1);
      expect(openTriangle({ scale: 0.1 }).dep().anchorUnder({ x: 60, y: 0 })).toBe(1);
    });

    it('uses the dispatching view scale when supplied', () => {
      const { dep } = openTriangle({ scale: 1 });
      expect(dep().anchorUnder({ x: 15, y: 0 }, { x: 4, y: 4 })).toBe(-1);
    });

    it("measures its reach at the scale the path's parallax layer is drawn with, not the camera's", () => {
      // A layer that does not zoom, under a camera at 4x: six plane units are six pixels, inside the default reach.
      expect(openTriangle({ scale: 4, parallax: { pan: 1, zoom: 0 } }).dep().anchorUnder({ x: 16, y: 0 })).toBe(1);
      expect(openTriangle({ scale: 4 }).dep().anchorUnder({ x: 16, y: 0 })).toBe(-1);
    });

    it('takes its reach from targets.anchorClickPx', () => {
      const kit = createKitSettingsStore({ targets: { anchorClickPx: 45 } });
      expect(openTriangle({ scale: 8, kit }).dep().anchorUnder({ x: 15, y: 0 })).toBe(1);
    });
  });

  it('reads the edit as it stands when a held dep sets anchors or switches the edited node', () => {
    const scene = {
      layers: [{ id: 'default' }],
      overrides: { read: () => undefined },
      renderOrder: () => [] as NodeId[],
      get: () => undefined,
      update: () => {},
    } as unknown as Scene<unknown, string, unknown>;
    const sel = { current: [] as NodeId[], set: () => {} } as unknown as SelectionApi;
    const state = createPathEditState();
    let reg!: DepRegistry;
    function Wire() {
      useEditAnchorsDepSource(scene, sel, { applyOps: () => {} }, state);
      return null;
    }
    render(
      <DepRegistryProvider>
        <Wire />
        <Capture onR={(r) => { reg = r; }} />
      </DepRegistryProvider>,
    );
    // Held from a read with nothing edited: entering an edit lets the same dep select anchors.
    const held = (reg.get as any)('editAnchors');
    held.setEditingId('a');
    held.setSelectedAnchors([0]);
    expect([...state.getSelectedAnchors()]).toEqual([0]);
    held.setMarquee({ x: 0, y: 0, width: 1, height: 1 });
    expect(state.getMarquee()).not.toBeNull();
    // Held from a read while editing 'a', after the edit moved to 'b': going back to 'a' clears b's anchors.
    const heldOnA = (reg.get as any)('editAnchors');
    state.setEditingId('b');
    state.setSelectedAnchors(new Set([3]));
    heldOnA.setEditingId('a');
    expect(state.getEditingId()).toBe('a');
    expect([...state.getSelectedAnchors()]).toEqual([]);
    expect(state.getMarquee()).toBeNull();
    // Held from a read while editing, after the edit ended: anchors are not written.
    state.setEditingId(null);
    heldOnA.setSelectedAnchors([1]);
    expect([...state.getSelectedAnchors()]).toEqual([]);
  });

  it('keeps a held dep’s anchor writes scoped across an asynchronous host switch', () => {
    const scene = createScene({ systemLayers: [{ id: 'default' }] });
    const sel = { current: [], set: () => {} } as unknown as SelectionApi;
    let hosted = 'a';
    let requested = hosted;
    const state = createPathEditState({ host: () => ({
      editingId: () => hosted,
      setEditingId: (id) => { requested = id ?? ''; },
    }) });
    let reg!: DepRegistry;
    function Wire() {
      useEditAnchorsDepSource(scene, sel, { applyOps: () => {} }, state);
      return null;
    }
    render(<DepRegistryProvider><Wire /><Capture onR={(r) => { reg = r; }} /></DepRegistryProvider>);
    const old = reg.get('editAnchors')!;
    const next = reg.get('editAnchors')!;
    next.setEditingId('b');
    next.setSelectedAnchors([1]);
    old.setSelectedAnchors([2]);
    expect(state.getSelectedAnchors().size).toBe(0);
    hosted = requested;
    expect([...state.getSelectedAnchors()]).toEqual([1]);

    state.setSelectedMark({ owner: 'extension', index: 0 });
    expect(old.selectedMark).toBeNull();
    expect(reg.get('editAnchors')!.selectedMark).toEqual({ owner: 'extension', index: 0 });
  });

  it('carries the anchor selection in the edit\'s entry, so undo and redo bring back the one numbering their path', () => {
    const polyPath = { kind: 'polygon', commands: new Uint8Array([0, 1, 1]), coords: new Float32Array([0, 0, 10, 0, 10, 10]) };
    const scene = {
      layers: [{ id: 'default' }],
      overrides: { read: () => undefined },
      renderOrder: () => ['poly'] as NodeId[],
      get: () => ({ id: 'poly', kind: 'mark', pose: polyPath, data: null }),
      update: () => {},
    } as unknown as Scene<unknown, string, unknown>;
    const sel = { current: ['poly'] as NodeId[], set: () => {} } as unknown as SelectionApi;
    const state = createPathEditState();
    type Applied = { apply(a: unknown): unknown; invert(): Applied };
    const entries: Applied[][] = [];
    const adapter = { setPose: () => {} };
    const applyOps = (ops: Applied[]) => {
      entries.push(ops);
      for (const op of ops) op.apply(adapter);
    };
    let reg!: DepRegistry;
    function Wire() {
      useEditAnchorsDepSource(scene, sel, { applyOps }, state);
      return null;
    }
    render(
      <DepRegistryProvider>
        <Wire />
        <Capture onR={(r) => { reg = r; }} />
      </DepRegistryProvider>,
    );
    const dep = (reg.get as any)('editAnchors');
    dep.setEditingId('poly');
    dep.setSelectedAnchors([0]);
    // An edit adding an anchor before the selected one, leaving the new one selected.
    dep.applyEdit('poly', { ...polyPath }, 'Add', undefined, undefined, [1]);
    expect([...state.getSelectedAnchors()]).toEqual([1]);
    const undo = entries[0].map((op) => op.invert()).reverse();
    for (const op of undo) op.apply(adapter);
    expect([...state.getSelectedAnchors()]).toEqual([0]);
    for (const op of undo.map((o) => o.invert()).reverse()) op.apply(adapter);
    expect([...state.getSelectedAnchors()]).toEqual([1]);
  });

  it('outlines the path a data override shows, and hands edits the stored data', () => {
    const stored = new PathBuilder().moveTo(0, 0).lineTo(10, 10).build();
    const shown = new PathBuilder().moveTo(0, 10).lineTo(10, 0).build();
    const scene = createScene<{ path: typeof stored }, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const id = scene.add({ kind: 'mark', layer: 'main', data: { path: stored }, pose: { x: 0, y: 0, width: 10, height: 10 } });
    scene.overrides.set(id, { data: (d) => ({ ...d, path: shown }) });
    scene.overrides.commit();
    const sel = { current: [id] as NodeId[], set: () => {} } as unknown as SelectionApi;
    let reg!: DepRegistry;
    function Wire() {
      useEditAnchorsDepSource(scene as unknown as Scene<unknown, string, unknown>, sel, { applyOps: vi.fn() });
      return null;
    }
    render(
      <DepRegistryProvider>
        <Wire />
        <Capture onR={(r) => { reg = r; }} />
      </DepRegistryProvider>,
    );
    const dep = (reg.get as any)('editAnchors');
    expect(Array.from(dep.getOutlinePath(id).coords)).toEqual([0, 10, 10, 0]);
    expect(dep.getNodeShape(id).data).toBe(scene.get(id)!.data);
    expect(Array.from(dep.getEditablePath(id).coords)).toEqual([0, 0, 10, 10]);
  });
});

