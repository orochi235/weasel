import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { IDENTITY_POSE_COMPOSITION, createScene, type Scene } from '@weasel-js/core';
import { ActionsProvider, DepRegistryProvider, useDepSource } from '@weasel-js/routing/react';
import type { DepName, NodeId } from '@weasel-js/routing';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';
import { measureNode } from '../measurement';
import { createMeasurements } from '../measurements';
import { createMeasurementsContribution } from '../measureContribution';
import { MeasureReadout } from './MeasureReadout';

afterEach(cleanup);

type AnyScene = Scene<unknown, string, unknown>;

function Deps({ scene }: { scene: AnyScene }) {
  useDepSource('scene' as DepName, () => scene as never);
  useDepSource('operands', () => ({ get: () => [], set: () => {} }) as never);
  return null;
}

/** The readout over a `width` by `height` canvas host that clips what leaves it. */
function mount(width: number, height: number) {
  const scene = createScene<unknown, 'main' | 'notes', unknown>({
    composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }, { id: 'notes', annotation: true }],
  }) as unknown as AnyScene;
  scene.add(measureNode('m' as NodeId, 'notes', { x: -12345.67, y: 0 }, { x: 98765.43, y: -45678.9 }));
  const ms = createMeasurements({ layer: 'notes' });
  const actions = createMeasurementsContribution(scene, ms).actions ?? [];
  render(
    <DepRegistryProvider>
      <ActionsProvider>
        <Deps scene={scene} />
        <RegisterActions actions={actions} />
        <div data-testid="host" style={{ position: 'relative', width, height, overflow: 'hidden' }}>
          <MeasureReadout scene={scene} measurements={ms} />
        </div>
      </ActionsProvider>
    </DepRegistryProvider>,
  );
  const readout = screen.getByRole('group', { name: 'Measurement' });
  const buttons = ['Move by', 'Rotate by', 'Delete', 'Clear all'].map((name) => screen.getByRole('button', { name }));
  return { host: screen.getByTestId('host'), readout, buttons, cells: [...readout.querySelectorAll(':scope > span')] };
}

const expectWithin = (el: Element, box: Element, axes: 'x' | 'xy' = 'xy') => {
  const r = el.getBoundingClientRect();
  const b = box.getBoundingClientRect();
  expect(r.left).toBeGreaterThanOrEqual(b.left);
  expect(r.right).toBeLessThanOrEqual(b.right);
  if (axes === 'x') return;
  expect(r.top).toBeGreaterThanOrEqual(b.top);
  expect(r.bottom).toBeLessThanOrEqual(b.bottom);
};

test('the readout and its commands stay inside a narrow canvas host', () => {
  const { host, readout, buttons, cells } = mount(320, 240);
  for (const el of [readout, ...buttons, ...cells]) expectWithin(el, host);
  const h = host.getBoundingClientRect();
  const r = readout.getBoundingClientRect();
  expect(r.left - h.left).toBeCloseTo(h.right - r.right, 0);
});

test('every command and value fits the width of a host narrower than a cell on one line', () => {
  const { host, readout, buttons, cells } = mount(140, 480);
  expectWithin(readout, host);
  for (const el of [...buttons, ...cells, ...cells.flatMap((c) => [...c.children])]) expectWithin(el, readout);
  expect(readout.scrollWidth).toBe(readout.clientWidth);
});

test('a host too short for the wrapped rows scrolls them, each command within reach', () => {
  const { host, readout, buttons, cells } = mount(320, 80);
  expectWithin(readout, host);
  expect(readout.scrollHeight).toBeGreaterThan(readout.clientHeight);
  for (const el of [...buttons, ...cells]) {
    el.scrollIntoView({ block: 'nearest' });
    expectWithin(el, readout);
  }
});

test('a roomy host holds the readout on one line, its commands at one height', () => {
  const { readout, buttons, cells } = mount(900, 240);
  const tops = [...buttons, ...cells].map((el) => el.getBoundingClientRect()).map((r) => (r.top + r.bottom) / 2);
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThan(2);
  expect(readout.scrollHeight).toBe(readout.clientHeight);
  for (const b of buttons) expect(b.getBoundingClientRect().height).toBe(buttons[0]!.getBoundingClientRect().height);
});
