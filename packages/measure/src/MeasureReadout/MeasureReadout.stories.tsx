import type { Meta, StoryObj } from '@weasel-js/forge';
import { IDENTITY_POSE_COMPOSITION, createScene, type Scene } from '@weasel-js/core';
import { ActionsProvider, DepRegistryProvider, useDepSource } from '@weasel-js/routing/react';
import type { DepName, NodeId } from '@weasel-js/routing';
import { measureNode } from '../measurement';
import { createMeasurements } from '../measurements';
import { createMeasurementsContribution } from '../measureContribution';
import { useMemo } from 'react';
import { MeasureReadout } from './MeasureReadout';
import s from './MeasureReadout.stories.module.css';
import { RegisterActions } from '@weasel-js/routing/testing/registerAction';

type AnyScene = Scene<unknown, string, unknown>;
type Pt = { x: number; y: number };

function Deps({ scene, selected }: { scene: AnyScene; selected: readonly string[] }) {
  useDepSource('scene' as DepName, () => scene as never);
  useDepSource('selection' as DepName, () => ({ get: () => selected, set: () => {} }) as never);
  useDepSource('operands', () => ({ get: () => selected, set: () => {} }) as never);
  return null;
}

/** One measurement from `from` to `to` on an annotation layer beside a shape, `shape`, with the
 *  measurement commands registered and `selected` as the content selection. */
function Held({ from, to, selected }: { from: Pt; to: Pt; selected: readonly string[] }) {
  const { x: fx, y: fy } = from;
  const { x: tx, y: ty } = to;
  const { scene, ms, actions } = useMemo(() => {
    const sc = createScene<unknown, 'main' | 'notes', unknown>({ composition: IDENTITY_POSE_COMPOSITION,
      systemLayers: [{ id: 'main' }, { id: 'notes', annotation: true }],
    }) as unknown as AnyScene;
    // The content the commands move and turn: what `selected` names by default.
    sc.add({ id: 'shape' as NodeId, kind: 'mark', layer: 'main', parent: null, data: {}, pose: { x: 40, y: 80, width: 60, height: 40, rotation: 0 } });
    sc.add(measureNode('m' as NodeId, 'notes', { x: fx, y: fy }, { x: tx, y: ty }));
    const m = createMeasurements({ layer: 'notes' });
    return { scene: sc, ms: m, actions: createMeasurementsContribution(sc, m).actions ?? [] };
  }, [fx, fy, tx, ty]);
  return (
    <DepRegistryProvider>
      <ActionsProvider>
        <Deps scene={scene} selected={selected} />
        <RegisterActions actions={actions} />
        <div className={s.stage}>
          <MeasureReadout scene={scene} measurements={ms} />
        </div>
      </ActionsProvider>
    </DepRegistryProvider>
  );
}

const meta: Meta<typeof Held> = {
  title: 'measure/MeasureReadout',
  component: Held,
  args: { from: { x: 10, y: 10 }, to: { x: 130, y: 60 }, selected: ['shape'] },
};
export default meta;

type Story = StoryObj<typeof Held>;

/** Down and to the right: the angle reads negative, clockwise below the horizontal. */
export const Measuring: Story = {};

/** Up and to the right: the angle reads positive, like a protractor, and dy is negative. */
export const Rising: Story = {
  args: { from: { x: 10, y: 200 }, to: { x: 183.2, y: 100 } },
};

/** Up and to the left: both offsets negative, with the minus sign, and an angle past 90°. */
export const Negative: Story = {
  args: { from: { x: 300, y: 200 }, to: { x: 12.5, y: 40 } },
};

/** Nothing selected: Move by and Rotate by are unavailable, and their tooltips say why. */
export const NothingSelected: Story = {
  args: { selected: [] },
};
