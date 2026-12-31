import { deepEqual } from '@weasel-js/registry';
import { type Action, ActionDisabledReason } from '@weasel-js/routing';
import type { LensActionApi, LensActionId } from './lensActionDefs';
import { setLensOps, settingsOf } from './lensScene';
import type { LensSettings } from './lensTypes';

/** One immediate action on the current lens, given its id and settings. */
type Run<C> = (lensId: string, settings: LensSettings<C>) => void;
export type Patch<C> = (s: LensSettings<C>) => Partial<Omit<LensSettings<C>, 'aim'>>;

/** Whether `patch` would change anything `s` holds. */
const changes = <C>(s: LensSettings<C>, patch: Partial<LensSettings<C>>): boolean =>
  Object.entries(patch).some(([k, v]) => !deepEqual(v, s[k as keyof LensSettings<C>]));

/** Builds actions that apply to the current lens, declining while none is up. */
export function lensActionFactory<C>(api: LensActionApi<C>) {
  /** The current lens and its settings, or null with none up. */
  const lens = () => {
    const lensId = api.current();
    const settings = lensId === null ? null : settingsOf(api.scene, lensId);
    return lensId === null || settings === null ? null : { lensId, settings };
  };
  const on = (
    id: LensActionId,
    label: string,
    run: Run<C>,
    enabled: (settings: LensSettings<C>) => true | string = () => true,
  ): Action => ({
    id,
    label,
    group: 'loupe',
    enabled: () => {
      const up = lens();
      return up === null ? ActionDisabledReason.NotApplicable : enabled(up.settings);
    },
    invoker: {
      timing: 'immediate',
      run() {
        const up = lens();
        if (up !== null && enabled(up.settings) === true) run(up.lensId, up.settings);
      },
    },
  });
  /** An action writing `patch` to the lens's settings: disabled where the write would change nothing. */
  const set = (
    id: LensActionId,
    label: string,
    patch: Patch<C>,
    enabled: (s: LensSettings<C>) => true | string = () => true,
  ) =>
    on(
      id,
      label,
      (lensId, s) => api.apply(setLensOps(api.scene, lensId, patch(s))),
      (s) => (changes(s, patch(s)) ? enabled(s) : ActionDisabledReason.NotApplicable),
    );
  return { on, set };
}
