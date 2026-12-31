/**
 * What the anchor-command labs share: a bar of controls over the canvas, and
 * opening steps run through the kit's own actions.
 */
import { dynamicActionId } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { useTrialSceneReset } from '@weasel-js/labkit';
import { type ReactNode, useEffect, useState } from 'react';
import s from './pathLab.module.css';

/**
 * Run `steps` once the canvas has registered its actions — the kit's own
 * actions, triggered as a key press would — and again after each Reset loads
 * into `scene`. Mount it after the canvas, so the canvas's effects have run.
 */
export function OpeningSteps({ scene, steps }: { scene: object; steps: ReadonlyArray<readonly [string, Record<string, unknown>?]> }) {
  const actions = useActionsRegistry();
  // Counted rather than run in the handler, so the steps run after every other Reset handler has.
  const [resets, setResets] = useState(0);
  useTrialSceneReset(scene, () => setResets((n) => n + 1));
  useEffect(() => {
    if (!actions) return;
    for (const [id, params] of steps) actions.trigger(dynamicActionId(id), params);
    // On mount and after a Reset only: the steps are the lab's opening state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actions, resets]);
  return null;
}

/** The trial's canvas with a bar of controls over its top-left corner, inside
 *  the trial because the canvas registers the actions the bar draws. */
export function PathLabStage({ bar, children }: { bar: ReactNode; children: ReactNode }) {
  return (
    <div className={s.stage}>
      {children}
      <div className={s.bar}>{bar}</div>
    </div>
  );
}
