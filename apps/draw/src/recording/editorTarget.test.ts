import { describe, expect, it, vi } from 'vitest';
import { asNodeId, createEnteredGroup, createScene, defaultCommitAdapter, recordTransform, type ToolsApi } from '@weasel-js/core';
import { createAddGuideOp, type Guide } from '@weasel-js/guides';
import { createMachinePathEditHost } from '@weasel-js/path-tools';
import type { ModeMachine } from '@weasel-js/modes';
import type { DrawScene } from '../drawDocument';
import { drawPrefs, drawReplayPrefsNow } from '../prefs';
import * as ops from '@weasel-js/core/ops';
import { createModeMachine, DEFAULT_MODES } from '@weasel-js/modes';
import type { WeaselDrawData, WeaselDrawLayer, WeaselDrawPose } from '../drawDocument';
import { drawToolOptionsNow } from '../toolOptions';
import { DRAW_LOAD_OPTIONS, reviveSnapshot } from '../persistence';
import { pagedDrawing } from '../sceneLoading';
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
  const sources = sourcesOver(scene, machine, tools, holdSave);
  const parts = editorRecordingParts(scene, machine, sources);
  const host = baselineOf({ scene: countingReplacements(() => scene), view: () => VIEW, setView: () => {}, ...parts }, () => afterPlay);
  return { scene, machine, host, saves, parts, sources };
}

/** A guide store as `useGuides` keeps one. */
function guideStore() {
  let list: readonly Guide[] = [];
  return {
    getGuides: () => list,
    addGuide: (g: Guide) => { list = [...list.filter((x) => x.id !== g.id), g]; },
    removeGuide: (id: string) => { list = list.filter((x) => x.id !== id); },
    clearGuides: () => { list = []; },
  };
}

/** The editor state around `scene` a recording reads: the shared entered group, a path-edit host on `machine`, a
 *  symmetry session that holds any group the scene has, and a guide store. */
function sourcesOver(scene: DrawScene, machine: ModeMachine, tools: ToolsApi | null, holdSave: () => () => void) {
  const symmetry = {
    held: null as string | null,
    hold(id: string | null) { symmetry.held = id !== null && scene.get(asNodeId(id)) ? id : null; },
  };
  return {
    tools, holdSave, symmetry, guides: guideStore(),
    entered: createEnteredGroup(scene), pathEdit: createMachinePathEditHost(machine),
  };
}

/** Tools over select, rect and pen that remember, as a canvas's do, the tool active as a mode is entered, and make it
 *  active again as it is left. */
function toolsFollowing(machine: ModeMachine, active: string) {
  let entry: string | null = null;
  let now: string | null = active;
  machine.registry.subscribe(() => {
    if (machine.registry.current().id === 'normal') {
      if (entry !== null) now = entry;
      entry = null;
    } else entry = now;
  });
  return {
    get active() { return now; },
    setActive: (id: string | null) => { now = id; },
    registry: { select: {}, rect: {}, pen: {} },
    has: () => true,
    modeReturnTool: () => (machine.registry.current().id === 'normal' ? undefined : entry),
  } as unknown as ToolsApi;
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

  it('carries the undo stack in the recording, so a recorded Undo reaches an edit made before Record, a guide step included', () => {
    const { scene, host, sources } = editor('keep');
    // A drawing as draw keeps one, which a recording's load leaves as it is.
    scene.loadState(pagedDrawing(reviveSnapshot(scene.toJSON())) as never, DRAW_LOAD_OPTIONS);
    scene.applyBatch([ops.insert({
      node: { kind: 'mark', layer: 'default', id: asNodeId('later'), pose: { x: 0, y: 0, width: 4, height: 4 }, data: {} },
    })], 'Draw', defaultCommitAdapter(scene));
    scene.applyBatch([createAddGuideOp(sources.guides, { id: 'g', axis: 'x', offset: 5 })], 'Add Guide', defaultCommitAdapter(scene));
    const recorded = JSON.parse(JSON.stringify(host.snapshot())) as ReturnType<typeof host.snapshot>;
    // Gone by the time the file plays.
    scene.history.undo();
    scene.history.undo();
    scene.history.clear();
    (host.restore(recorded!) as () => void)();
    expect([sources.guides.getGuides().map((g) => g.id), scene.get(asNodeId('later')) !== undefined]).toEqual([['g'], true]);
    scene.history.undo();
    expect(sources.guides.getGuides()).toEqual([]);
    scene.history.undo();
    expect(scene.get(asNodeId('later'))).toBeUndefined();
  });

  it('puts back the undo stack with its guide steps, so Undo after the replay takes back the guide first', () => {
    const { scene, host, sources } = editor();
    scene.applyBatch([createAddGuideOp(sources.guides, { id: 'g', axis: 'x', offset: 5 })], 'Add Guide', defaultCommitAdapter(scene));
    const putBack = host.restore({ version: 2, scene: EMPTY, view: VIEW } as never) as () => void;
    putBack();
    scene.history.undo();
    expect([sources.guides.getGuides(), scene.get(asNodeId('rect')) !== undefined]).toEqual([[], true]);
  });

  it("plays without a recording's undo stack, saying so, when its drawing does not load as it was taken", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { scene, host } = editor('keep');
    const recorded = JSON.parse(JSON.stringify(host.snapshot())) as ReturnType<typeof host.snapshot>;
    (host.restore({ ...recorded!, scene: EMPTY }) as () => void)();
    expect(scene.history.canUndo()).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/recording's undo history.*mismatched/));
    warn.mockRestore();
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
    const tools = { active: 'select', setActive, registry: { select: {} }, has: () => true, modeReturnTool: () => undefined } as unknown as ToolsApi;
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
    expect([importStands(), saves]).toEqual([true, { held: 1, released: 1 }]);
    machine.leaveMode();
    expect(scene.history.canUndo()).toBe(true);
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

  it("refuses Play while a mode's journal holds an edit, changing nothing, and plays over one with none", () => {
    const { scene, machine, host, saves } = editor();
    machine.enterMode('free-transform', { targetId: null });
    (host.restore({ version: 2, scene: EMPTY, view: VIEW } as never) as () => void)();
    expect(machine.registry.current().id).toBe('free-transform');
    scene.applyBatch([ops.setPose({ id: asNodeId('rect'), from: scene.get(asNodeId('rect'))!.pose, to: { x: 5, y: 0, width: 10, height: 10 } })], 'Move', defaultCommitAdapter(scene));
    saves.held = 0;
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
    const tools = { active: 'select', setActive, registry: { select: {} }, has: () => true, modeReturnTool: () => undefined } as unknown as ToolsApi;
    const { host } = editor('restore', tools);
    const putBack = host.restore({ version: 2, scene: EMPTY, view: VIEW, tool: 'replay.recording' } as never) as () => void;
    expect(setActive).not.toHaveBeenCalledWith('replay.recording');
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/tool "replay.recording"/));
    putBack();
    warn.mockRestore();
  });

  it('puts every part of the replay state back after a replay that changed them all, and plays each recorded part', () => {
    const scene = createScene<WeaselDrawData, WeaselDrawLayer, WeaselDrawPose>({ systemLayers: [{ id: 'default' }] });
    const machine = createModeMachine({ modes: DEFAULT_MODES, history: scene.history, journalSoftModes: () => drawPrefs().get('modes.undo') === 'mode' });
    scene.setActiveJournalAccessor(() => machine.getActiveJournal());
    // A drawing as draw keeps one, which a recording's load leaves as it is, so its undo stack still pairs with it.
    scene.loadState(pagedDrawing(reviveSnapshot(scene.toJSON())) as never, DRAW_LOAD_OPTIONS);
    const node = (id: string, kind: 'group' | 'mark', parent?: string) => ({
      kind, layer: 'default' as WeaselDrawLayer, id: asNodeId(id), pose: { x: 0, y: 0, width: 10, height: 10 }, data: {},
      ...(parent ? { parent: asNodeId(parent) } : {}),
    });
    scene.applyBatch([
      ops.insert({ node: node('g1', 'group') }), ops.insert({ node: node('g2', 'group') }),
      ops.insert({ node: node('p1', 'mark', 'g1') }), ops.insert({ node: node('p2', 'mark', 'g2') }),
    ], 'Draw', defaultCommitAdapter(scene));
    const tools = toolsFollowing(machine, 'select');
    const sources = sourcesOver(scene, machine, tools, () => () => {});
    const target = { scene: countingReplacements(() => scene), view: () => view, setView: (v: typeof VIEW) => { view = v; }, ...editorRecordingParts(scene, machine, sources) };
    let view = VIEW;
    const host = baselineOf(target);
    /** Every part, read as a replay compares them. */
    const read = () => ({
      ...host.snapshot(), scene: undefined, guides: sources.guides.getGuides(), modeAt: machine.registry.current().id,
      prefsNow: drawReplayPrefsNow(), optionsNow: drawToolOptionsNow(),
    });
    /** Put every part in a state of its own, `n` telling the two apart. */
    const change = (n: 1 | 2) => {
      if (machine.registry.current().id !== 'normal') machine.leaveMode();
      drawPrefs().set('modes.undo', 'document');
      drawPrefs().set('view.snapping', n === 2);
      sources.guides.clearGuides();
      sources.guides.addGuide({ id: `g${n}`, axis: n === 1 ? 'x' : 'y', offset: n * 10 });
      sources.entered.leaveAll();
      sources.entered.enter(asNodeId(`g${n}`));
      sources.symmetry.hold(`g${n}`);
      recordTransform(scene, { kind: 'translate', dx: n, dy: 0 }, [`p${n}`]);
      tools.setActive(n === 1 ? 'pen' : 'rect');
      machine.enterMode('path-edit', { targetId: `p${n}` });
      sources.pathEdit.setSelectedAnchors(new Set([n]));
      tools.setActive(n === 1 ? 'select' : 'pen');
      scene.setSelection([asNodeId(`p${n}`)]);
      view = { x: n, y: n, scale: { x: n, y: n } };
    };
    change(1);
    const recorded = JSON.parse(JSON.stringify(host.snapshot())) as ReturnType<typeof host.snapshot>;
    const first = read();
    change(2);
    const second = read();
    expect(second).not.toEqual(first);
    const putBack = host.restore(recorded!) as () => void;
    expect(read()).toEqual(first);
    // Leaving the recorded mode inside the replay goes back to the tool the recording's mode would.
    machine.leaveMode();
    expect(tools.active).toBe('pen');
    machine.enterMode('path-edit', { targetId: 'p1' });
    // A toggle inside the replay never reaches the user's own.
    drawPrefs().set('view.spacingHints', false);
    putBack();
    expect(read()).toEqual(second);
    machine.leaveMode();
    expect(tools.active).toBe('rect');
    drawPrefs().reset();
  });
});
