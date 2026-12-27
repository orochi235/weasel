import { useSyncExternalStore, type ReactElement } from 'react';
import {
  actionItems,
  useActionsRegistry,
  type Action,
  type ActionItem,
  type Scene,
} from '@weasel-js/core';
import { dynamicActionId } from '@weasel-js/routing';
import { RAD_TO_DEG } from '@weasel-js/geom';
import { decimal, qty } from '@weasel-js/quantity';
import { reasonLabel, useActionStates } from '@weasel-js/ui/components/ActionBar';
import { ActionButton } from '@weasel-js/ui/components/ActionButton';
import { MEASURE_ACTION_IDS } from '../actionIds';
import { measureMagnification } from '../measurement';
import { shownMeasurement, type Measurements } from '../measurements';
import s from './MeasureReadout.module.css';

const COMMANDS: readonly [string, string][] = [
  [MEASURE_ACTION_IDS.moveBy, 'Move by'],
  [MEASURE_ACTION_IDS.rotateBy, 'Rotate by'],
  [MEASURE_ACTION_IDS.delete, 'Delete'],
  [MEASURE_ACTION_IDS.clear, 'Clear all'],
];

const AT = decimal({ places: 2, grouping: false });
const format = (n: number): string => qty(n, AT).text;
const NONE: readonly Action[] = Object.freeze([]);
const noSubscribe = (): (() => void) => () => {};

/** Props for {@link MeasureReadout}. */
export interface MeasureReadoutProps {
  /** The scene the measurements are nodes of. */
  scene: Scene<unknown, string, unknown>;
  /** The same object `useMeasureTool` and `createMeasurementsContribution` are given. */
  measurements: Measurements;
  /** Additional class for the root, to place it. */
  className?: string;
}

function useCommands(): { items: ActionItem[]; trigger: (item: ActionItem) => void } {
  const registry = useActionsRegistry();
  const all = useSyncExternalStore(
    registry ? registry.subscribe : noSubscribe,
    registry ? registry.list : () => NONE,
    registry ? registry.list : () => NONE,
  );
  const items = COMMANDS.flatMap(([id]) => all.filter((a) => a.id === id).flatMap(actionItems));
  return { items, trigger: ({ action, params }) => { registry?.trigger(dynamicActionId(action.id), params); } };
}

/**
 * The measurement readout: a chip pinned to the bottom of the nearest
 * positioned ancestor, showing the measurement a measure drag is drawing,
 * else the picked one, else the newest — its distance, offset, and angle in
 * the units of the frame its ends landed in, its world lengths divided by that
 * frame's magnification (`measureMagnification`) — with Move by, Rotate by, Delete, and Clear all from the
 * actions registry. A command that cannot run says why in its tooltip. The
 * angle reads like a protractor, counterclockwise-positive: a line rising to
 * the right at 30° reads 30°, and Rotate by turns the selection that way.
 */
export function MeasureReadout({ scene, measurements: ms, className }: MeasureReadoutProps): ReactElement | null {
  useSyncExternalStore(scene.subscribe, scene.getVersion, scene.getVersion);
  // A drag editing a measurement publishes it as an override until it commits.
  useSyncExternalStore(scene.overrides.subscribe, scene.overrides.getGeneration, scene.overrides.getGeneration);
  // Read through `shownMeasurement` below; subscribed so a new pick or draft re-renders.
  useSyncExternalStore(ms.picked.subscribe, ms.picked.get, ms.picked.get);
  useSyncExternalStore(ms.draft.subscribe, ms.draft.get, ms.draft.get);
  const { items, trigger } = useCommands();
  const states = useActionStates(items);
  const m = shownMeasurement(scene, ms)?.measurement;
  if (!m) return null;
  const mag = measureMagnification(scene, m.frames);
  const cells: [string, string][] = [
    ['Distance', format(m.distance / mag)],
    ['ΔX', format(m.dx / mag)],
    ['ΔY', format(m.dy / mag)],
    ['Angle', `${format(m.angle * RAD_TO_DEG)}°`],
  ];
  return (
    <div className={[s.readout, className].filter(Boolean).join(' ')} role="group" aria-label="Measurement">
      <div className={s.actions} role="toolbar" aria-label="Measurement commands">
        {COMMANDS.map(([cmd, label]) => {
          const i = items.findIndex((it) => it.action.id === cmd);
          const item = items[i];
          const state = states[i];
          if (!item || !state) return null;
          return (
            <ActionButton
              key={cmd}
              label={label}
              description={item.description}
              grade={item.grade}
              labeled
              disabled={state.disabled}
              {...(state.disabledReason !== undefined ? { disabledReason: reasonLabel(state.disabledReason) } : {})}
              onPress={() => trigger(item)}
            />
          );
        })}
      </div>
      {cells.map(([name, value]) => (
        <span key={name} className={s.cell}>
          <span className={s.name}>{name}</span>
          <span className={s.value}>{value}</span>
        </span>
      ))}
    </div>
  );
}
