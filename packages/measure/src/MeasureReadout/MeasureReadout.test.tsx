import { describe, it, expect } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { IDENTITY_POSE_COMPOSITION, createScene, type Scene } from '@weasel-js/core';
import { ActionsProvider, DepRegistryProvider, useDepSource } from '@weasel-js/routing/react';
import type { Action, DepName, NodeId } from '@weasel-js/routing';
import { measureNode, type MeasureFrames } from '../measurement';
import { createMeasurements, measureIds } from '../measurements';
import { createMeasurementsContribution } from '../measureContribution';
import { MEASURE_ACTION_IDS } from '../actionIds';
import { MeasureReadout } from './MeasureReadout';
import s from './MeasureReadout.module.css';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';

type AnyScene = Scene<unknown, string, unknown>;

function Deps({ scene, selected }: { scene: AnyScene; selected: string[] }) {
  useDepSource('scene' as DepName, () => scene as never);
  useDepSource('selection' as DepName, () => ({ get: () => selected, set: () => {} }) as never);
  useDepSource('operands', () => ({ get: () => selected, set: () => {} }) as never);
  return null;
}

function setup(adapt: (a: Action) => Action = (a) => a) {
  const scene = createScene<unknown, 'main' | 'notes', unknown>({ composition: IDENTITY_POSE_COMPOSITION,
    systemLayers: [{ id: 'main' }, { id: 'notes', annotation: true }],
  }) as unknown as AnyScene;
  const ms = createMeasurements({ layer: 'notes' });
  const add = (id: string, a: { x: number; y: number }, b: { x: number; y: number }, frames?: MeasureFrames) =>
    act(() => { scene.add(measureNode(id as NodeId, 'notes', a, b, frames)); });
  const actions = (createMeasurementsContribution(scene, ms).actions ?? []).map(adapt);
  const view = (selected: string[]) => (
    <DepRegistryProvider>
      <ActionsProvider>
        <Deps scene={scene} selected={selected} />
        <RegisterActions actions={actions} />
        <MeasureReadout scene={scene} measurements={ms} />
      </ActionsProvider>
    </DepRegistryProvider>
  );
  return { scene, ms, add, view };
}

const values = () => [...document.querySelectorAll(`.${s.value}`)].map((el) => el.textContent);
const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

describe('MeasureReadout', () => {
  it('shows nothing until something is measured', () => {
    const rig = setup();
    const { container } = render(rig.view([]));
    expect(container.firstChild).toBeNull();
  });

  it('reads the newest measurement, and the picked one once one is picked', () => {
    const rig = setup();
    render(rig.view(['box']));
    rig.add('a', { x: 10, y: 10 }, { x: 40, y: -30 });
    rig.add('b', { x: 0, y: 0 }, { x: 5, y: 0 });
    expect(values()).toEqual(['5.00', '5.00', '0.00', '0.00°']);
    expect(screen.queryByRole('status')).toBeNull();
    act(() => rig.ms.picked.set('a' as NodeId));
    expect(values()).toEqual(['50.00', '30.00', '−40.00', '53.13°']);
  });

  it('reads a measurement as shown while a drag moves it, before the drag commits', () => {
    const rig = setup();
    render(rig.view(['box']));
    rig.add('a', { x: 0, y: 0 }, { x: 5, y: 0 });
    const moved = measureNode('a' as NodeId, 'notes', { x: 0, y: 0 }, { x: 0, y: 9 });
    act(() => rig.scene.overrides.set('a' as NodeId, { data: () => moved.data, pose: moved.pose } as never));
    expect(values()[0]).toBe('9.00');
    act(() => rig.scene.overrides.clear('a' as NodeId));
    expect(values()[0]).toBe('5.00');
  });

  it('reads a measure drag in progress over the rest', () => {
    const rig = setup();
    render(rig.view(['box']));
    rig.add('a', { x: 0, y: 0 }, { x: 5, y: 0 });
    act(() => rig.ms.draft.set({ start: { x: 0, y: 0 }, end: { x: 0, y: 7 }, dx: 0, dy: 7, distance: 7, angle: -Math.PI / 2 }));
    expect(values()[0]).toBe('7.00');
  });

  it("reads a measurement inside a magnified frame in that frame's units", () => {
    const rig = setup();
    const scope = (drawnAt: number) => ({ system: { base: 'in', units: { in: 1 } }, drawnAt });
    const frame = (id: string, drawnAt: number) => {
      rig.scene.add({ id: id as NodeId, kind: 'group', layer: 'main', parent: null, pose: {}, data: {}, units: scope(drawnAt) } as never);
      return id as NodeId;
    };
    const drawer = frame('drawer', 0.4);
    const twin = frame('twin', 0.4);
    const detail = frame('detail', 2);
    render(rig.view([]));
    rig.add('a', { x: 0, y: 0 }, { x: 12, y: 16 }, { start: drawer, end: drawer });
    expect(values()).toEqual(['50.00', '30.00', '40.00', '−53.13°']);
    // Frames declaring equal scopes agree; frames that disagree read in world.
    rig.add('b', { x: 0, y: 0 }, { x: 4, y: 0 }, { start: drawer, end: twin });
    expect(values()[0]).toBe('10.00');
    rig.add('c', { x: 0, y: 0 }, { x: 4, y: 0 }, { start: drawer, end: detail });
    expect(values()[0]).toBe('4.00');
    rig.add('d', { x: 0, y: 0 }, { x: 4, y: 0 }, { start: drawer, end: null });
    expect(values()[0]).toBe('4.00');
  });

  it('grays out Move by and Rotate by with nothing selected, and says why', () => {
    const rig = setup();
    render(rig.view([]));
    rig.add('a', { x: 0, y: 0 }, { x: 5, y: 0 });
    const move = button('Move by');
    expect(move.getAttribute('aria-disabled')).toBe('true');
    // Kept focusable, so its tooltip can say why.
    expect(move.disabled).toBe(false);
    expect(move.getAttribute('aria-description')).toBe('Selection required');
    expect(button('Rotate by').getAttribute('aria-disabled')).toBe('true');
    expect(button('Delete').getAttribute('aria-disabled')).toBeNull();
  });

  it('offers no Delete while a drawing shows, and offers it again once the drawing ends', () => {
    const rig = setup();
    render(rig.view([]));
    rig.add('a', { x: 0, y: 0 }, { x: 5, y: 0 });
    act(() => rig.ms.draft.set({ start: { x: 0, y: 0 }, end: { x: 0, y: 7 }, dx: 0, dy: 7, distance: 7, angle: -Math.PI / 2 }));
    expect(button('Delete').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button('Delete'));
    expect(measureIds(rig.scene, rig.ms)).toEqual(['a']);
    act(() => rig.ms.draft.set(null));
    expect(button('Delete').getAttribute('aria-disabled')).toBeNull();
  });

  it('deletes the current measurement, and clears them all', () => {
    const rig = setup();
    render(rig.view([]));
    rig.add('a', { x: 0, y: 0 }, { x: 5, y: 0 });
    rig.add('b', { x: 0, y: 0 }, { x: 9, y: 0 });
    fireEvent.click(button('Delete'));
    expect(measureIds(rig.scene, rig.ms)).toEqual(['a']);
    fireEvent.click(button('Clear all'));
    expect(measureIds(rig.scene, rig.ms)).toEqual([]);
  });

  it('runs Delete with the params of the variant it was drawn from', () => {
    const rig = setup((a) => (a.id === MEASURE_ACTION_IDS.delete
      ? { ...a, settings: undefined, variants: [{ key: 'first', label: 'Delete first', params: { id: 'a' } }] } : a));
    render(rig.view([]));
    rig.add('a', { x: 0, y: 0 }, { x: 5, y: 0 });
    rig.add('b', { x: 0, y: 0 }, { x: 9, y: 0 });
    fireEvent.click(button('Delete'));
    expect(measureIds(rig.scene, rig.ms)).toEqual(['b']);
  });
});
