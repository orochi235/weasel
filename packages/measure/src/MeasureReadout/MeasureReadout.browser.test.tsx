import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import {
  IDENTITY_POSE_COMPOSITION, ActionsProvider, createScene, DepRegistryProvider, useDepSource,
  type DepName, type NodeId, type Scene,
} from '@weasel-js/core';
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

test('the readout and its commands stay inside a narrow canvas host', () => {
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
        <div data-testid="host" style={{ position: 'relative', width: 320, height: 240, overflow: 'hidden' }}>
          <MeasureReadout scene={scene} measurements={ms} />
        </div>
      </ActionsProvider>
    </DepRegistryProvider>,
  );
  const host = screen.getByTestId('host').getBoundingClientRect();
  const readout = screen.getByRole('group', { name: 'Measurement' });
  const inside = (el: Element) => {
    const r = el.getBoundingClientRect();
    expect(r.left).toBeGreaterThanOrEqual(host.left);
    expect(r.right).toBeLessThanOrEqual(host.right);
    expect(r.top).toBeGreaterThanOrEqual(host.top);
    expect(r.bottom).toBeLessThanOrEqual(host.bottom);
  };
  inside(readout);
  for (const name of ['Move by', 'Rotate by', 'Delete', 'Clear all']) inside(screen.getByRole('button', { name }));
  for (const cell of readout.querySelectorAll(':scope > span')) inside(cell);
  const r = readout.getBoundingClientRect();
  expect(r.left - host.left).toBeCloseTo(host.right - r.right, 0);
});
