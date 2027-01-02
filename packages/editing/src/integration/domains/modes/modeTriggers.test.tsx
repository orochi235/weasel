/**
 * A mode's declared double-click trigger reaches the canvas's dispatcher as a binding on the
 * routing kinds the mode names, installed by the `createModeTriggersContribution` contribution.
 */
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import { act, cleanup } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { createModeRegistry, DEFAULT_MODES, type ModeDefinition } from '@weasel-js/modes';
import type { Fill } from '@weasel-js/paint';
import { pathFromD, type PolygonPath } from '@weasel-js/geom';
import { SceneCanvas, createModeTriggersContribution, type ModeTriggerHandlers } from '@weasel-js/core';
import { createScene, asNodeId, createEnteredGroup } from '@weasel-js/core/engine';
import { drawPreset } from '../../../presets/composites';

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as {
    getContext: (...args: unknown[]) => unknown;
    setPointerCapture: (...args: unknown[]) => void;
    releasePointerCapture: (...args: unknown[]) => void;
  };
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});
afterEach(() => cleanup());

const NOTE: ModeDefinition = {
  id: 'note', kind: 'soft', allows: [], scoping: false,
  entry: { trigger: 'double-click-target', targets: ['text', 'image'] },
};
const UNTARGETED: ModeDefinition = { id: 'loose', kind: 'soft', allows: [], scoping: false, entry: { trigger: 'double-click-target' } };

describe('createModeTriggersContribution', () => {
  it('binds a double-click on each kind a mode targets, and nothing for a mode with no targets', () => {
    const registry = createModeRegistry({ modes: [DEFAULT_MODES[0]!, NOTE, UNTARGETED], initial: 'normal' });
    const entry = createModeTriggersContribution(registry, { enter: () => {} });
    expect(entry.actions!.map((a) => a.id)).toEqual(['mode.note.trigger']);
    expect(entry.actions![0]!.defaultBinding).toEqual([
      { spec: { kind: 'doubleClick', target: 'kind:text' }, opts: { id: 'mode.note.trigger.doubleClick.text' } },
      { spec: { kind: 'doubleClick', target: 'kind:image' }, opts: { id: 'mode.note.trigger.doubleClick.image' } },
    ]);
  });

  it('applies the binding kinds to direct invocation and the double-click body', () => {
    const registry = createModeRegistry({ modes: [DEFAULT_MODES[0]!, NOTE], initial: 'normal' });
    const enter = vi.fn();
    const action = createModeTriggersContribution(registry, { enter }).actions![0]!;
    const point = { x: 1, y: 1 };
    const body = { id: 'target', bodyTarget: 'unselected-body' as const, bodyKind: 'text' };
    const deps = { hitAt: () => body };
    expect(action.enabled?.(deps, point)).toBe(true);
    expect(action.enabled?.({ hitAt: () => ({ ...body, bodyKind: 'rect' }) }, point)).not.toBe(true);
    expect(action.enabled?.({
      hitAt: () => ({ ...body, doubleClick: { ...body, id: 'group', bodyKind: 'group' } }),
    }, point)).not.toBe(true);
    expect(enter).not.toHaveBeenCalled();
  });

  it('binds nothing without an `enter` to run', () => {
    const registry = createModeRegistry({ modes: [DEFAULT_MODES[0]!, NOTE], initial: 'normal' });
    expect(createModeTriggersContribution(registry, {}).actions).toEqual([]);
  });
});

type D = { path?: PolygonPath; fill?: Fill; text?: string };
const FILL: Fill = { paint: { color: '#888' } };
type P = { x: number; y: number; width: number; height: number };
const square = (x: number): P => ({ x, y: 0, width: 30, height: 30 });

const triangle = () => pathFromD('M 0 0 L 30 0 L 30 30 Z') as PolygonPath;

function setup(handlers: ModeTriggerHandlers, enteredId?: string) {
  const registry = createModeRegistry({ modes: DEFAULT_MODES, initial: 'normal' });
  const scene = createScene<D, 'main', P>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: asNodeId('p'), kind: 'mark', layer: 'main', pose: square(0), data: { path: triangle(), fill: FILL } });
  scene.add({ id: asNodeId('t'), kind: 'mark', layer: 'main', pose: square(40), data: { text: 'hi' } });
  // outer > inner > member, all drawn over x 120..150.
  scene.add({ id: asNodeId('outer'), kind: 'group', layer: 'main', pose: square(120), data: {} } as never);
  scene.add({ id: asNodeId('inner'), kind: 'group', layer: 'main', parent: asNodeId('outer'),
    pose: square(0), data: {} } as never);
  scene.add({ id: asNodeId('member'), kind: 'mark', layer: 'main', parent: asNodeId('inner'),
    pose: square(0), data: { path: triangle(), fill: FILL } } as never);
  const entered = createEnteredGroup(scene);
  if (enteredId) entered.enter(asNodeId(enteredId));
  const { container } = render(
    <SceneCanvas features={[drawPreset]} scene={scene} layers={{}} width={200} height={40}
      ambient={[createModeTriggersContribution(registry, handlers)]} modes={registry}
      enteredGroup={entered} />,
  );
  const canvas = container.querySelector('canvas')!;
  const doubleClick = (x: number) => act(() => {
    for (const type of ['pointerdown', 'pointerup', 'pointerdown', 'pointerup']) {
      canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: 15, pointerId: 1, button: 0, buttons: 1 }));
    }
  });
  return { doubleClick, entered };
}

describe('createModeTriggersContribution on a canvas', () => {
  it('enters the mode targeting the kind under a double-click, on the node there', () => {
    const enter = vi.fn();
    setup({ enter }).doubleClick(15);
    expect(enter).toHaveBeenCalledExactlyOnceWith('path-edit', 'p');
  });

  it('enters nothing on a kind no mode targets, or on empty canvas', () => {
    const enter = vi.fn();
    const t = setup({ enter });
    t.doubleClick(55);
    t.doubleClick(100);
    expect(enter).not.toHaveBeenCalled();
  });

  it('asks `canEnter` with the mode and the node, and enters nothing where it says no', () => {
    const enter = vi.fn();
    const canEnter = vi.fn(() => false);
    setup({ enter, canEnter }).doubleClick(15);
    expect(canEnter).toHaveBeenCalledWith('path-edit', 'p');
    expect(enter).not.toHaveBeenCalled();
  });

  it('leaves a double-click on a grouped member to the select tool, which enters the group', () => {
    const enter = vi.fn();
    setup({ enter }).doubleClick(135);
    expect(enter).not.toHaveBeenCalled();
  });

  it('leaves a double-click on a nested group inside the entered one to the select tool, which drills in', () => {
    const enter = vi.fn();
    const t = setup({ enter }, 'outer');
    t.doubleClick(135);
    expect(enter).not.toHaveBeenCalled();
    expect(t.entered.get()).toBe('inner');
  });

  it('enters path-edit on a member path with no further group above it inside the entered one', () => {
    const enter = vi.fn();
    setup({ enter }, 'inner').doubleClick(135);
    expect(enter).toHaveBeenCalledExactlyOnceWith('path-edit', 'member');
  });
});
