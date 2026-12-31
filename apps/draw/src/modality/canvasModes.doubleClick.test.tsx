/**
 * Which mode a double-click on the canvas enters in draw, through a real `<SceneCanvas>` wired the
 * way Workspace wires it: `useCanvasModes`, the machine's path-edit host, the scoping dim's
 * `isPointerInteractive`, which the canvas's hit-test honors, and the entered group.
 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { useState, type ReactElement } from 'react';
import { createScopingDim, DEFAULT_MODES } from '@weasel-js/modes';
import { solid } from '@weasel-js/paint';
import {
  SceneCanvas, asNodeId, createEnteredGroup, createScene, hasEditablePath, type EnteredGroupApi,
} from '@weasel-js/core';
import { pathFromD, type PolygonPath } from '@weasel-js/geom';
import type { SelectionApi } from '@weasel-js/routing';
import type { DrawScene } from '../drawDocument';
import { createModeMachine, type ModeMachine } from '@weasel-js/modes';
import { modeScope } from './modeScope';
import { createMachinePathEditHost } from '@weasel-js/path-tools';
import { useCanvasModes } from './useCanvasModes';
import * as pathTools from '@weasel-js/path-tools/presets';
import * as textTools from '@weasel-js/text-tools/presets';
import { useSelection } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';

beforeAll(() => {
  (HTMLCanvasElement.prototype as unknown as { getContext: () => null }).getContext = () => null;
});
afterEach(() => cleanup());

function fakeHistory() {
  return {
    beginJournal: vi.fn(() => ({ applyBatch: vi.fn(), commit: vi.fn(), cancel: vi.fn(), suspend: vi.fn() })),
    resumeJournal: vi.fn(),
    entries: () => ({ undo: [], redo: [] }),
  };
}

const square = (x: number) => ({ x, y: 0, width: 30, height: 30 });
/** Left edge of each node; a double-click lands 15px in. `group` spans `member` and `inner`, whose
 *  one child is `deep`. */
const AT = { anchored: 0, anchorless: 40, text: 80, member: 120, deep: 160, empty: 200 } as const;

function Harness({ machine, into }: { machine: ModeMachine; into: (entered: EnteredGroupApi, scene: DrawScene, selection: SelectionApi) => void }): ReactElement {
  const [scene] = useState(() => {
    const s = createScene({ systemLayers: [{ id: 'main' }] });
    const leaf = (id: string, x: number, data: unknown) =>
      s.add({ id: asNodeId(id), kind: 'mark', layer: 'main', data, pose: square(x) } as never);
    leaf('anchored', AT.anchored, { path: pathFromD('M 0 0 L 30 0 L 30 30 L 0 30 Z') as PolygonPath, fill: { paint: solid('#888') } });
    // Routed as a `path`, drawn and picked as its commands, and of a kind path edit cannot open.
    const outline = pathFromD('M 0 0 L 30 0 L 30 30 L 0 30 Z') as PolygonPath;
    leaf('anchorless', AT.anchorless, { path: { ...outline, kind: 'spiro' }, fill: { paint: solid('#888') } });
    leaf('text', AT.text, { text: 'hello' });
    // `x` is in world; a child is stored in its container's frame.
    const worldX = new Map<string, number>();
    const localX = (parent: string | undefined, x: number) => x - (parent ? worldX.get(parent)! : 0);
    const container = (id: string, parent: string | undefined, x: number, width: number) => {
      worldX.set(id, x);
      return s.add({
        id: asNodeId(id), kind: 'group', layer: 'main', data: {}, pose: { ...square(localX(parent, x)), width },
        ...(parent ? { parent: asNodeId(parent) } : {}),
      } as never);
    };
    const member = (id: string, parent: string, x: number) => s.add({
      id: asNodeId(id), kind: 'mark', layer: 'main', parent: asNodeId(parent),
      data: { path: pathFromD('M 0 0 L 30 0 L 30 30 Z') as PolygonPath, fill: { paint: solid('#888') } }, pose: square(localX(parent, x)),
    } as never);
    container('group', undefined, AT.member, 70);
    member('member', 'group', AT.member);
    container('inner', 'group', AT.deep, 30);
    member('deep', 'inner', AT.deep);
    return s as unknown as DrawScene;
  });
  const selection = useSelection({ mode: 'multiple', scene });
  const [pathEdit] = useState(() => createMachinePathEditHost(machine, { editable: (id) => hasEditablePath(scene.get(asNodeId(id))) }));
  const [dim] = useState(() => createScopingDim({
    registry: machine.registry,
    getTargetIds: modeScope(machine, scene),
  }));
  const [entered] = useState(() => createEnteredGroup(scene));
  into(entered, scene, selection);
  const modes = useCanvasModes(machine, scene, selection, pathEdit);
  return (
    <SceneCanvas features={[presets.draw, pathTools.paths, textTools.text]} scene={scene} selection={selection} layers={{}} width={240} height={60}
      ambient={modes.ambient}
      isPointerInteractive={dim.isPointerInteractive}
      enteredGroup={entered}
      modes={machine.registry}
      pathEdit={modes.pathEdit} />
  );
}

function setup() {
  const machine = createModeMachine({ modes: DEFAULT_MODES, history: fakeHistory() as never });
  let entered!: EnteredGroupApi;
  let scene!: DrawScene;
  let selection!: SelectionApi;
  render(<Harness machine={machine} into={(e, s, sel) => { entered = e; scene = s; selection = sel; }} />);
  const doubleClick = (x: number) => {
    const canvas = document.querySelector('canvas')!;
    const press = (type: string) =>
      canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x + 15, clientY: 15, pointerId: 1 }));
    act(() => { press('pointerdown'); press('pointerup'); press('pointerdown'); press('pointerup'); });
  };
  const state = () => ({ mode: machine.registry.current().id, target: machine.getActiveTargetId() });
  return { machine, doubleClick, state, entered: () => entered.get(), scene: () => scene, selection: () => selection };
}

describe('double-click mode entry in draw', () => {
  it('a path with anchors enters path-edit on it', () => {
    const t = setup();
    t.doubleClick(AT.anchored);
    expect(t.state()).toEqual({ mode: 'path-edit', target: 'anchored' });
  });

  it('a path with no anchors enters path-edit on it too', () => {
    const t = setup();
    t.doubleClick(AT.anchorless);
    expect(t.state()).toEqual({ mode: 'path-edit', target: 'anchorless' });
  });

  it('text enters no mode: the edit opening is what enters text-edit', () => {
    const t = setup();
    t.doubleClick(AT.text);
    expect(t.state()).toEqual({ mode: 'normal', target: null });
    expect(document.querySelectorAll('[contenteditable="true"]')).toHaveLength(1);
  });

  it('a grouped path enters its group, in no mode', () => {
    const t = setup();
    t.doubleClick(AT.member);
    expect(t.state()).toEqual({ mode: 'normal', target: null });
    expect(t.entered()).toBe('group');
  });

  it('a path two groups deep enters the outermost group first', () => {
    const t = setup();
    t.doubleClick(AT.deep);
    expect(t.entered()).toBe('group');
  });

  it('inside the entered group, a double-click enters the next group in, then edits the path', () => {
    const t = setup();
    t.doubleClick(AT.deep);
    t.doubleClick(AT.deep);
    expect(t.entered()).toBe('inner');
    t.doubleClick(AT.deep);
    expect(t.state()).toEqual({ mode: 'path-edit', target: 'deep' });
    expect(t.entered()).toBe('inner');
  });

  it('inside the entered group, a path in no further group opens path-edit and keeps the group', () => {
    const t = setup();
    t.doubleClick(AT.member);
    t.doubleClick(AT.member);
    expect(t.state()).toEqual({ mode: 'path-edit', target: 'member' });
    expect(t.entered()).toBe('group');
  });

  it('empty canvas enters no mode', () => {
    const t = setup();
    t.doubleClick(AT.empty);
    expect(t.state()).toEqual({ mode: 'normal', target: null });
  });

  it('a path with no anchors leaves a strict mode alone', () => {
    const t = setup();
    act(() => t.machine.enterMode('crop', {}));
    t.doubleClick(AT.anchorless);
    expect(t.state()).toEqual({ mode: 'crop', target: null });
  });

  it('a path with anchors takes path-edit from another soft mode, as one without does', () => {
    const t = setup();
    act(() => t.machine.enterMode('text-edit', { targetId: 'text' }));
    t.doubleClick(AT.anchored);
    expect(t.state()).toEqual({ mode: 'path-edit', target: 'anchored' });
  });

  it('a locked path enters no mode, with anchors or without, even selected', () => {
    const t = setup();
    act(() => {
      t.selection().set([asNodeId('anchored')]);
      t.scene().setLocked(asNodeId('anchored'), true);
      t.scene().setLocked(asNodeId('anchorless'), true);
    });
    t.doubleClick(AT.anchored);
    expect(t.state()).toEqual({ mode: 'normal', target: null });
    t.doubleClick(AT.anchorless);
    expect(t.state()).toEqual({ mode: 'normal', target: null });
  });

  it('a path with no anchors that path-edit on another path dims enters nothing', () => {
    const t = setup();
    t.doubleClick(AT.anchored);
    t.doubleClick(AT.anchorless);
    expect(t.state()).toEqual({ mode: 'path-edit', target: 'anchored' });
  });

  it('a double-click outside the entered group leaves it on the first press, and the second reaches the path', () => {
    const t = setup();
    t.doubleClick(AT.member);
    t.doubleClick(AT.anchorless);
    expect(t.entered()).toBeNull();
    expect(t.state()).toEqual({ mode: 'path-edit', target: 'anchorless' });
  });
});
