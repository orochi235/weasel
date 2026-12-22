/**
 * `<SceneCanvas>` over a read-only editing session: whatever its presets bind, it selects and changes nothing, and
 * one turned read-only partway through a drag refuses the drag's commit.
 */
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { act } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { SceneCanvas } from '@weasel-js/core';
import { asNodeId, createEditingSession, createScene, effectivePose, type Scene } from '@weasel-js/core/engine';
import { drawPreset, pickPreset, transformPreset } from '../../presets/composites';
import { editPreset } from '../../presets/edit';
import { movePreset } from '../../presets/transform';

type D = { kind: 'rect' };
type P = { x: number; y: number; width: number; height: number; rotation: number };
type S = Scene<D, 'main', P>;

beforeAll(() => {
  const proto = HTMLCanvasElement.prototype as unknown as Record<string, unknown>;
  proto.getContext = vi.fn(() => null);
  proto.setPointerCapture = vi.fn();
  proto.releasePointerCapture = vi.fn();
});

const A = asNodeId('a');

/** A scene holding one box, moved once and back, so there is something both to undo and to redo. */
function makeScene(): S {
  const s = createScene<D, 'main', P>({ systemLayers: [{ id: 'main' }] });
  const pose = { x: 0, y: 0, width: 50, height: 50, rotation: 0 };
  s.add({ id: A, kind: 'mark', layer: 'main', pose, data: { kind: 'rect' } });
  s.setPose(A, { ...pose, x: 5 });
  s.undo();
  return s;
}

function mount(readOnly: boolean) {
  const scene = makeScene();
  const session = createEditingSession(scene, { readOnly });
  const { container } = render(
    <SceneCanvas<D, 'main', P> scene={session} width={200} height={200}
      features={[pickPreset, movePreset, transformPreset, editPreset, drawPreset]} />,
  );
  const canvas = container.querySelector('canvas')!;
  const pointer = (type: string, x: number, y: number) => act(() => {
    canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 1, button: 0 }));
  });
  const key = (init: KeyboardEventInit) => act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
    window.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, ...init }));
  });
  return { scene, session, pointer, key, saved: () => JSON.stringify(scene.toJSON()) };
}

describe('<SceneCanvas> over a read-only session', () => {
  it('selects on a click, and no key edits, undoes, or redoes', () => {
    const { scene, session, pointer, key, saved } = mount(true);
    const before = saved();
    pointer('pointerdown', 20, 20);
    pointer('pointerup', 20, 20);
    expect(session.getSelection()).toEqual([A]);
    key({ key: 'z', ctrlKey: true });
    key({ key: 'z', ctrlKey: true, shiftKey: true });
    key({ key: 'Delete' });
    key({ key: 'd', ctrlKey: true });
    key({ key: 'ArrowRight' });
    expect(saved()).toBe(before);
    expect([scene.history.undoDepth(), scene.history.redoDepth()]).toEqual([1, 1]);
  });

  it('leaves the document alone on a drag, with no preview left behind', () => {
    const { session, pointer, saved } = mount(true);
    const before = saved();
    pointer('pointerdown', 20, 20);
    pointer('pointermove', 60, 20);
    pointer('pointerup', 60, 20);
    expect(saved()).toBe(before);
    expect(session.overrides.ids()).toEqual([]);
  });

  it('turned read-only partway through a drag, refuses its commit and shows the box where it was', () => {
    const { session, pointer, saved } = mount(false);
    const before = saved();
    pointer('pointerdown', 20, 20);
    pointer('pointermove', 60, 20);
    expect(effectivePose(session, session.get(A)!).x).not.toBe(0);
    act(() => session.setReadOnly(true));
    pointer('pointerup', 60, 20);
    expect(saved()).toBe(before);
    expect(effectivePose(session, session.get(A)!).x).toBe(0);
  });

  it('edits again once turned back', () => {
    const { scene, session, pointer } = mount(true);
    act(() => session.setReadOnly(false));
    pointer('pointerdown', 20, 20);
    pointer('pointermove', 60, 20);
    pointer('pointerup', 60, 20);
    expect(scene.get(A)!.pose.x).toBe(40);
  });
});
