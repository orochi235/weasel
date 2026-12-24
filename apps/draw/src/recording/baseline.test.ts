import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useState } from 'react';
import { asNodeId, createScene, isPageStructure, pagesOf, pathFromD } from '@weasel-js/core';
import type { WeaselDrawData, WeaselDrawLayer, WeaselDrawPose } from '../drawDocument';
import { baselineOf, type RecordingTarget } from './baseline';

/** A target with no tools, in normal mode with no history, unless `over` gives them. */
const target = (over: Pick<RecordingTarget, 'scene' | 'view' | 'setView'> & Partial<RecordingTarget>): RecordingTarget => ({
  tool: () => null, setTool: () => false,
  mode: () => ({ id: 'normal' }), leaveMode: () => {}, enterMode: () => false, journalOpen: () => false,
  pairHistory: () => null, restoreHistory: () => {}, holdSave: () => () => {},
  ...over,
});

const newScene = () =>
  createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({ systemLayers: [{ id: 'default' }] });

describe('a recording baseline', () => {
  it('survives the recording file and puts the scene and the camera back', () => {
    const recorded = newScene();
    const path = pathFromD('M0 0 L10 0 L10 10 Z');
    recorded.add({
      kind: 'mark', layer: 'default', id: asNodeId('tri'),
      pose: { x: 0, y: 0, width: 10, height: 10 }, data: { path },
    });
    const view = { x: 7, y: 8, scale: { x: 2, y: 2 } };
    const snapshot = baselineOf(target({ scene: recorded, view: () => view, setView: vi.fn() })).snapshot()!;
    const fromFile = JSON.parse(JSON.stringify(snapshot)) as typeof snapshot;

    const replayed = newScene();
    replayed.add({
      kind: 'mark', layer: 'default', id: asNodeId('stale'),
      pose: { x: 0, y: 0, width: 1, height: 1 }, data: {},
    });
    const setView = vi.fn();
    baselineOf(target({ scene: replayed, view: () => view, setView })).restore(fromFile);

    expect(replayed.get(asNodeId('stale'))).toBeUndefined();
    expect(replayed.get(asNodeId('tri'))!.data.path).toEqual(path);
    expect(setView).toHaveBeenCalledWith(view);
  });

  it('loads a baseline naming a function this build lacks, as a reload does, and says so', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const replayed = newScene();
    const scene = {
      version: 2, systemLayers: [{ id: 'default' }],
      nodes: [{ id: 'g', kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {}, layoutKey: 'gone' }],
    };
    baselineOf(target({ scene: replayed, view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), setView: vi.fn() }))
      .restore({ version: 2, scene, view: { x: 0, y: 0, scale: { x: 1, y: 1 } } } as never);
    expect(replayed.get(asNodeId('g'))).toBeDefined();
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/"g".*layout.*"gone"/));
    warn.mockRestore();
  });

  it('brings back the pages an older baseline kept as a document value, each root on its page, as a reload does', () => {
    const replayed = newScene();
    const scene = {
      version: 2, systemLayers: [{ id: 'default' }],
      nodes: [{ id: 'm', kind: 'mark', layer: 'default', pose: { x: 900, y: 0, width: 10, height: 10 }, data: {} }],
      doc: { 'core:pages': { pages: [{ id: 'p1', width: 816, height: 1056 }, { id: 'p2', width: 816, height: 1056 }] } },
    };
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    baselineOf(target({ scene: replayed, view: () => view, setView: vi.fn() })).restore({ version: 2, scene, view } as never);
    expect(pagesOf(replayed)?.pages.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(replayed.get(asNodeId('m'))!.parent).toBe('p2');
    expect(replayed.roots.filter((id) => !isPageStructure(replayed.get(id)!))).toEqual([]);
  });

  it('refuses a view draw cannot show, leaving the scene as it was', () => {
    const replayed = newScene();
    replayed.add({ kind: 'mark', layer: 'default', id: asNodeId('kept'), pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} });
    const setView = vi.fn();
    const scene = { version: 2, systemLayers: [{ id: 'default' }], nodes: [] };
    const restore = baselineOf(target({ scene: replayed, view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), setView })).restore;
    expect(() => restore({ version: 2, scene, view: { x: 0, y: 0, zoom: 2 } } as never)).toThrow("The recording's view is not one draw can show");
    expect(replayed.get(asNodeId('kept'))).toBeDefined();
    expect(setView).not.toHaveBeenCalled();
  });

  it('has the camera committed by the time restore returns, before the first replayed press', () => {
    const start = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const camera = renderHook(() => useState(start));
    const recorded = { x: 40, y: 30, scale: { x: 3, y: 3 } };
    const scene = { version: 2, systemLayers: [{ id: 'default' }], nodes: [] };
    baselineOf(target({ scene: newScene(), view: () => camera.result.current[0], setView: camera.result.current[1] }))
      .restore({ version: 2, scene, view: recorded } as never);
    expect(camera.result.current[0]).toEqual(recorded);
    camera.unmount();
  });

  it('carries the active tool and makes it active again before the first event, keeping the current tool where it has none', () => {
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const snapshot = baselineOf(target({ scene: newScene(), view: () => view, setView: vi.fn(), tool: () => 'rect' })).snapshot()!;
    expect(snapshot.tool).toBe('rect');

    const setTool = vi.fn(() => true);
    const replaying = baselineOf(target({ scene: newScene(), view: () => view, setView: vi.fn(), tool: () => 'hand', setTool }));
    replaying.restore(JSON.parse(JSON.stringify(snapshot)) as typeof snapshot);
    expect(setTool).toHaveBeenCalledWith('rect');
    setTool.mockClear();
    const { tool: _tool, ...untooled } = snapshot;
    replaying.restore(untooled);
    expect(setTool).not.toHaveBeenCalled();
  });

  it('says so when the tool a recording began under is not in this build', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const scene = { version: 2, systemLayers: [{ id: 'default' }], nodes: [] };
    baselineOf(target({ scene: newScene(), view: () => view, setView: vi.fn() })).restore({ version: 2, scene, view, tool: 'gone' } as never);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/tool "gone"/));
    warn.mockRestore();
  });

  it("hands back what puts the drawing, the camera, and the tool back once the replay ends, and leaves the replay's when told to keep it", () => {
    const live = newScene();
    live.add({ kind: 'mark', layer: 'default', id: asNodeId('mine'), pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} });
    let view = { x: 5, y: 6, scale: { x: 1, y: 1 } };
    let tool = 'pen';
    const editor = target({
      scene: live, view: () => view, setView: (v) => { view = v; }, tool: () => tool, setTool: (id) => { tool = id; return true; },
    });
    const recorded = { x: 0, y: 0, scale: { x: 2, y: 2 } };
    const scene = { version: 2, systemLayers: [{ id: 'default' }], nodes: [] };
    const putBack = baselineOf(editor).restore({ version: 2, scene, view: recorded, tool: 'rect' } as never);
    expect([live.get(asNodeId('mine')), view, tool]).toEqual([undefined, recorded, 'rect']);
    expect(putBack).toBeTypeOf('function');
    (putBack as () => void)();
    expect(live.get(asNodeId('mine'))).toBeDefined();
    expect([view, tool]).toEqual([{ x: 5, y: 6, scale: { x: 1, y: 1 } }, 'pen']);

    const kept = baselineOf(editor, () => 'keep').restore({ version: 2, scene, view: recorded } as never);
    (kept as () => void)();
    expect([live.get(asNodeId('mine')), view]).toEqual([undefined, recorded]);
  });
});
