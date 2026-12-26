import { describe, expect, it, vi } from 'vitest';
import { asNodeId, createScene, defaultCommitAdapter, type ToolsApi } from '@weasel-js/core';
import * as ops from '@weasel-js/core/ops';
import { createModeMachine, DEFAULT_MODES } from '@weasel-js/modes';
import type { WeaselDrawData, WeaselDrawLayer, WeaselDrawPose } from '../drawDocument';
import { baselineOf, countingReplacements, type AfterPlay } from './baseline';
import { editorRecordingParts } from './editorTarget';
import { documentReplacements } from '../svgOpenOrder';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const EMPTY = { version: 2, systemLayers: [{ id: 'default' }], nodes: [] };

/** A draw scene with one rectangle drawn as an undoable edit, a mode machine on its history, and a target over both. */
function editor(afterPlay: AfterPlay = 'restore', tools: ToolsApi | null = null, undo: 'mode' | 'document' = 'mode') {
  const scene = createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({ systemLayers: [{ id: 'default' }] });
  const machine = createModeMachine({ modes: DEFAULT_MODES, history: scene.history, journalSoftModes: () => undo === 'mode' });
  scene.setActiveJournalAccessor(() => machine.getActiveJournal());
  scene.applyBatch([ops.insert({
    node: { kind: 'mark', layer: 'default', id: asNodeId('rect'), pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} },
  })], 'Draw rectangle', defaultCommitAdapter(scene));
  const saves = { held: 0, released: 0 };
  const holdSave = () => { saves.held += 1; return () => { saves.released += 1; }; };
  const parts = editorRecordingParts(scene, machine, tools, holdSave);
  const host = baselineOf({ scene: countingReplacements(() => scene), view: () => VIEW, setView: () => {}, ...parts }, () => afterPlay);
  return { scene, machine, host, saves, parts };
}

describe("a replay over draw's editor", () => {
  it('puts the drawing back with its undo stack once the replay ends, and holds the autosave until then', () => {
    const { scene, host, saves } = editor();
    const putBack = host.restore({ version: 2, scene: EMPTY, view: VIEW } as never) as () => void;
    expect([scene.get(asNodeId('rect')), scene.history.canUndo(), saves]).toEqual([undefined, false, { held: 1, released: 0 }]);
    putBack();
    expect(scene.get(asNodeId('rect'))).toBeDefined();
    expect(saves).toEqual({ held: 1, released: 1 });
    scene.history.undo();
    expect(scene.get(asNodeId('rect'))).toBeUndefined();
  });

  it("keeps the replay's drawing when told to, and lets the autosave go so it is saved", () => {
    const { scene, host, saves } = editor('keep');
    const release = host.restore({ version: 2, scene: EMPTY, view: VIEW } as never) as () => void;
    release();
    expect([scene.get(asNodeId('rect')), saves.released]).toEqual([undefined, 1]);
  });

  it('refuses a baseline it cannot decode before setting anything aside, leaving a pending Import standing', () => {
    const { scene, host, saves } = editor();
    const importStands = documentReplacements(scene).capture();
    expect(() => host.restore({ version: 2, scene: { nodes: 'not a drawing' }, view: VIEW } as never)).toThrow();
    expect([scene.get(asNodeId('rect')) !== undefined, scene.history.canUndo(), importStands(), saves])
      .toEqual([true, true, true, { held: 0, released: 0 }]);
  });

  it("re-enters the user's mode and tool, reloading nothing, when the scene refuses the baseline's load", () => {
    const setActive = vi.fn();
    const tools = { active: 'select', setActive, registry: { select: {} }, has: () => true } as unknown as ToolsApi;
    const { scene, machine, host, saves } = editor('restore', tools);
    scene.history.undo();
    scene.history.redo();
    machine.enterMode('path-edit', { targetId: 'rect' });
    const importStands = documentReplacements(scene).capture();
    const load = vi.spyOn(scene, 'loadState').mockImplementationOnce(() => { throw new Error('refused'); });
    expect(() => host.restore({ version: 2, scene: EMPTY, view: VIEW, tool: 'rect' } as never)).toThrow('refused');
    expect(load).toHaveBeenCalledTimes(1);
    expect([machine.registry.current().id, machine.getActiveTargetId()]).toEqual(['path-edit', 'rect']);
    expect(setActive).toHaveBeenLastCalledWith('select');
    expect([importStands(), scene.history.canUndo(), saves]).toEqual([true, true, { held: 1, released: 1 }]);
  });

  it('puts the drawing back, counting the reload, when the baseline fails after its load went through', () => {
    const { scene, host, saves } = editor();
    const importStands = documentReplacements(scene).capture();
    expect(() => host.restore({ version: 2, scene: EMPTY, view: VIEW, selection: 7 } as never)).toThrow();
    expect([scene.get(asNodeId('rect')) !== undefined, scene.history.canUndo(), importStands(), saves])
      .toEqual([true, true, false, { held: 1, released: 1 }]);
  });

  it("leaves the mode a replay ended in, journal and all, before putting the drawing back", () => {
    const { scene, machine, host } = editor();
    const putBack = host.restore({ version: 2, scene: EMPTY, view: VIEW } as never) as () => void;
    machine.enterMode('free-transform', { targetId: null });
    putBack();
    expect([machine.registry.current().id, scene.get(asNodeId('rect')) !== undefined, scene.history.canUndo()]).toEqual(['normal', true, true]);
  });

  it('refuses Play while a mode keeps a journal open, changing nothing', () => {
    const { scene, machine, host, saves } = editor();
    machine.enterMode('free-transform', { targetId: null });
    expect(() => host.restore({ version: 2, scene: EMPTY, view: VIEW } as never)).toThrow(/open mode/);
    expect([scene.get(asNodeId('rect')) !== undefined, saves.held]).toEqual([true, 0]);
  });

  it('refuses Play while a mode records to the document history with edits Discard would take back', () => {
    const { scene, machine, host, saves } = editor('restore', null, 'document');
    machine.enterMode('path-edit', { targetId: 'rect' });
    // A mode with no edits of its own still plays, and is re-entered after.
    const putBack = host.restore({ version: 2, scene: EMPTY, view: VIEW } as never) as () => void;
    putBack();
    expect(machine.registry.current().id).toBe('path-edit');
    scene.applyBatch([ops.setPose({ id: asNodeId('rect'), from: scene.get(asNodeId('rect'))!.pose, to: { x: 5, y: 0, width: 10, height: 10 } })], 'Move', defaultCommitAdapter(scene));
    expect(() => host.restore({ version: 2, scene: EMPTY, view: VIEW } as never)).toThrow(/open mode/);
    expect(saves.held).toBe(1);
    machine.discardMode();
    expect(scene.get(asNodeId('rect'))!.pose.x).toBe(0);
  });

  it("replays in the mode the recording began in, on its node, and back in the user's mode after", () => {
    const { machine, host } = editor();
    const recorded = { ...EMPTY, nodes: [{ id: 'p', kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} }] };
    const putBack = host.restore({ version: 2, scene: recorded, view: VIEW, mode: { id: 'path-edit', target: 'p' } } as never) as () => void;
    expect([machine.registry.current().id, machine.getActiveTargetId()]).toEqual(['path-edit', 'p']);
    putBack();
    expect(machine.registry.current().id).toBe('normal');
  });

  it("plays a recording with no mode in the user's mode, re-entered over the loaded scene, without a warning", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { scene, machine, host } = editor('restore', null, 'document');
    machine.enterMode('path-edit', { targetId: 'rect' });
    const withRect = scene.toJSON();
    let putBack = host.restore({ version: 2, scene: withRect, view: VIEW } as never) as () => void;
    expect([machine.registry.current().id, machine.getActiveTargetId()]).toEqual(['path-edit', 'rect']);
    putBack();
    // A loaded scene without the node plays in normal mode.
    putBack = host.restore({ version: 2, scene: EMPTY, view: VIEW } as never) as () => void;
    expect(machine.registry.current().id).toBe('normal');
    putBack();
    expect([machine.registry.current().id, machine.getActiveTargetId()]).toEqual(['path-edit', 'rect']);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('snapshots the open mode and its node', () => {
    const { machine, host } = editor();
    machine.enterMode('path-edit', { targetId: 'rect' });
    expect(host.snapshot()!.mode).toEqual({ id: 'path-edit', target: 'rect' });
    machine.leaveMode();
    expect(host.snapshot()!.mode).toEqual({ id: 'normal' });
  });

  it('plays in normal mode, with a warning, a mode this build lacks, one whose node is gone, or one only an edit opens', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { machine, host } = editor();
    const recorded = { ...EMPTY, nodes: [{ id: 'p', kind: 'mark', layer: 'default', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} }] };
    for (const mode of [{ id: 'gone' }, { id: 'path-edit', target: 'missing' }, { id: 'text-edit', target: 'p' }]) {
      const putBack = host.restore({ version: 2, scene: recorded, view: VIEW, mode } as never) as () => void;
      expect(machine.registry.current().id).toBe('normal');
      putBack();
    }
    expect(warn).toHaveBeenCalledTimes(3);
    warn.mockRestore();
  });

  it('plays under the tool now active, with a warning, when the recorded tool is an ambient contribution', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const setActive = vi.fn();
    const tools = { active: 'select', setActive, registry: { select: {} }, has: () => true } as unknown as ToolsApi;
    const { host } = editor('restore', tools);
    const putBack = host.restore({ version: 2, scene: EMPTY, view: VIEW, tool: 'replay.recording' } as never) as () => void;
    expect(setActive).not.toHaveBeenCalledWith('replay.recording');
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/tool "replay.recording"/));
    putBack();
    warn.mockRestore();
  });
});
