import { useMemo, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import { useActionsRegistry, useOngoingAction } from '@weasel-js/routing/react';
import type { InvokeParams } from '@weasel-js/routing';
import type { EditCallbacks } from '@weasel-js/ui-input';
import { useControlEdits } from '../../useControlEdits';

/** What {@link useActionEdit} hands a control: the edit callbacks, and the value to draw. */
export type ActionEdit<V> = Required<EditCallbacks<V>> & {
  /** `value`, or while an edit runs, where the edit has reached: an action previews on the canvas, not in `value`. */
  shown: V;
};

/**
 * Edit callbacks that run the ongoing action `actionId`, for any control keeping the kit's edit protocol
 * (`docs/conventions.md`, "Edit callbacks"): a `Slider`, an `InlineRange` (as `onValueInput`, `onValueChange` and
 * `onValueCancel`), a paint or a curve editor. `toParams` turns the control's value into the action's params or returns null to refuse it, and
 * `value` is what the control edits; draw `shown`.
 *
 * `onInput` begins the action on an edit's first preview and moves it on each one after, `onChange` ends it, and
 * `onCancel` ends it unkept, so one drag is one run of the action and one undo step, with no coalescing window.
 * A key step, which the protocol reports as a preview and its commit, is a run and an undo step of its own, as a
 * nudge is.
 *
 * One edit of the control's drives at most one run. A run still going when the hook unmounts, takes another action, or
 * finds another actions registry in scope ends unkept. Once the run has ended, by that or by the dispatcher (Escape, a
 * tool switch, another control beginning the action), `shown` is `value` again and the rest of the drag does nothing.
 *
 * With no action reachable, or one that refuses the edit's first preview, the whole edit does nothing and `shown` stays
 * `value`, though the action could run before the edit ends.
 */
export function useActionEdit<Id extends string, V>(
  actionId: Id,
  toParams: (value: V) => InvokeParams<Id> | null,
  value: NoInfer<V>,
): ActionEdit<V> {
  const registry = useActionsRegistry();
  const owner = useMemo(() => ({ actionId, registry }), [actionId, registry]);
  const edit = useOngoingAction(actionId, { onEnded: () => edits.end() });
  const map = useLatest(toParams);
  const { shown, edits } = useControlEdits<V>(
    value, {
      onChange: (v) => {
        const params = map.current(v);
        if (params === null) edit.cancel();
        else edit.commit(params);
      },
      onCancel: () => edit.cancel(),
    }, { owner },
  );
  /** Set while the action's refusal of a first preview is passed on, so the control's edit opens as refused. */
  const refused = useRef(false);
  const callbacks = useMemo(() => {
    // `mixed`: the control has settled whether its value changed, and `value` may be one of several it stands for.
    const control = edits.nested<V>(edits, () => (refused.current ? null : edits.begin(undefined, { mixed: true })));
    return {
      onInput: (v: V) => {
        if (control.over) return;
        const params = map.current(v);
        refused.current = params === null || !edit.input(params);
        control.onInput(v);
        refused.current = false;
      },
      onChange: control.onChange,
      onCancel: control.onCancel,
    };
  }, [edit, edits, map]);
  return { ...callbacks, shown };
}
