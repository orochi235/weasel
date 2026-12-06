import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useState } from 'react';
import { asNodeId, createScene, isPageStructure, pagesOf, pathFromD } from '@weasel-js/core';
import type { WeaselDrawData, WeaselDrawLayer, WeaselDrawPose } from '../drawDocument';
import { baselineOf } from './baseline';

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
    const snapshot = baselineOf({ scene: recorded, view: () => view, setView: vi.fn() }).snapshot()!;
    const fromFile = JSON.parse(JSON.stringify(snapshot)) as typeof snapshot;

    const replayed = newScene();
    replayed.add({
      kind: 'mark', layer: 'default', id: asNodeId('stale'),
      pose: { x: 0, y: 0, width: 1, height: 1 }, data: {},
    });
    const setView = vi.fn();
    baselineOf({ scene: replayed, view: () => view, setView }).restore(fromFile);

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
    baselineOf({ scene: replayed, view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), setView: vi.fn() })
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
    baselineOf({ scene: replayed, view: () => view, setView: vi.fn() }).restore({ version: 2, scene, view } as never);
    expect(pagesOf(replayed)?.pages.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(replayed.get(asNodeId('m'))!.parent).toBe('p2');
    expect(replayed.roots.filter((id) => !isPageStructure(replayed.get(id)!))).toEqual([]);
  });

  it('refuses a view draw cannot show, leaving the scene as it was', () => {
    const replayed = newScene();
    replayed.add({ kind: 'mark', layer: 'default', id: asNodeId('kept'), pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} });
    const setView = vi.fn();
    const scene = { version: 2, systemLayers: [{ id: 'default' }], nodes: [] };
    const restore = baselineOf({ scene: replayed, view: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), setView }).restore;
    expect(() => restore({ version: 2, scene, view: { x: 0, y: 0, zoom: 2 } } as never)).toThrow("The recording's view is not one draw can show");
    expect(replayed.get(asNodeId('kept'))).toBeDefined();
    expect(setView).not.toHaveBeenCalled();
  });

  it('has the camera committed by the time restore returns, before the first replayed press', () => {
    const start = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    const camera = renderHook(() => useState(start));
    const recorded = { x: 40, y: 30, scale: { x: 3, y: 3 } };
    const scene = { version: 2, systemLayers: [{ id: 'default' }], nodes: [] };
    baselineOf({ scene: newScene(), view: () => camera.result.current[0], setView: camera.result.current[1] })
      .restore({ version: 2, scene, view: recorded } as never);
    expect(camera.result.current[0]).toEqual(recorded);
    camera.unmount();
  });
});
