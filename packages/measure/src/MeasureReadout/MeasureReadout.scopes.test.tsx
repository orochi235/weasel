import { expect, it } from 'vitest';
import { act, fireEvent, render, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import {
  ActionsProvider, createScene, DepRegistryProvider, IDENTITY_POSE_COMPOSITION, useDepSource,
  type DepName, type NodeId, type Scene,
} from '@weasel-js/core';
import type { ActionsRegistry } from '@weasel-js/routing';
import { InputScope, useActionsRegistry, useYoke, Yoke } from '@weasel-js/routing/react';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';
import { measureNode } from '../measurement';
import { createMeasurements, measureIds } from '../measurements';
import { createMeasurementsContribution } from '../measureContribution';
import { MeasureReadout } from './MeasureReadout';

type AnyScene = Scene<unknown, string, unknown>;

/** A canvas's scene holding one measurement, `id`, with what it registers and the readout over it. */
function measured(id: string) {
  const scene = createScene<unknown, 'main' | 'notes', unknown>({
    composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'main' }, { id: 'notes', annotation: true }],
  }) as unknown as AnyScene;
  scene.add(measureNode(id as NodeId, 'notes', { x: 0, y: 0 }, { x: 5, y: 0 }));
  const ms = createMeasurements({ layer: 'notes' });
  const actions = createMeasurementsContribution(scene, ms).actions ?? [];
  let registry: ActionsRegistry | null = null;
  function Canvas() {
    registry = useActionsRegistry();
    useDepSource('scene' as DepName, () => scene as never);
    useDepSource('operands', () => ({ get: () => [], set: () => {} }) as never);
    return <RegisterActions actions={actions} />;
  }
  return {
    canvas: <Canvas />,
    readout: <div data-testid={id}><MeasureReadout scene={scene} measurements={ms} /></div>,
    /** Use this canvas, as a press on it does. */
    use: () => act(() => registry!.activate()),
    ids: () => measureIds(scene, ms),
  };
}

const page = (children: ReactNode) => render(<DepRegistryProvider><ActionsProvider>{children}</ActionsProvider></DepRegistryProvider>);

it("offers a readout's commands only while the canvas last used is its own", () => {
  const a = measured('a');
  const b = measured('b');
  const view = page(<><InputScope>{a.canvas}</InputScope><InputScope>{b.canvas}</InputScope>{a.readout}{b.readout}</>);
  const del = (id: string) => within(view.getByTestId(id)).getByRole('button', { name: 'Delete' });
  b.use();
  expect(del('a').getAttribute('aria-disabled')).toBe('true');
  expect(del('a').getAttribute('aria-description')).toBe('Commands act on the canvas last used, which is not this one');
  expect(del('b').getAttribute('aria-disabled')).toBeNull();
  fireEvent.click(del('a'));
  expect([a.ids(), b.ids()]).toEqual([['a'], ['b']]);

  a.use();
  expect(del('a').getAttribute('aria-disabled')).toBeNull();
  expect(del('b').getAttribute('aria-disabled')).toBe('true');
  fireEvent.click(del('a'));
  expect([a.ids(), b.ids()]).toEqual([[], ['b']]);
});

it('keeps every readout live where each canvas and its readout share a yoke', () => {
  const a = measured('a');
  const b = measured('b');
  function Pane({ of }: { of: ReturnType<typeof measured> }) {
    const yoke = useYoke();
    return <><InputScope yoke={yoke}>{of.canvas}</InputScope><Yoke value={yoke}>{of.readout}</Yoke></>;
  }
  const view = page(<><Pane of={a} /><Pane of={b} /></>);
  const del = (id: string) => within(view.getByTestId(id)).getByRole('button', { name: 'Delete' });
  b.use();
  expect(del('a').getAttribute('aria-disabled')).toBeNull();
  expect(del('b').getAttribute('aria-disabled')).toBeNull();
  fireEvent.click(del('a'));
  expect([a.ids(), b.ids()]).toEqual([[], ['b']]);
});
