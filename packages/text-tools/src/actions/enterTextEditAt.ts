import type {} from '../actionParamSchema';
import { ActionDisabledReason, defineAction, isBody } from '@weasel-js/routing';

/**
 * Opens the top-most text node at the pointer in place, the caret at the glyph
 * there, through the `textEdit` dep. It declines where no text is under the
 * pointer, and where the double-click names a group above the text, whose own
 * double-click enters it, as `enterPathEdit` declines there. `enterTextEdit`
 * opens the selection instead.
 */
export const enterTextEditAtAction = defineAction({
  id: 'enterTextEditAt',
  label: 'Edit text here',
  defaultBinding: [{
    spec: { kind: 'doubleClick', target: { kindOf: isBody } },
    opts: { id: 'enterTextEditAt.doubleClick', yields: true },
  }],
  eligible: { mode: 'normal' },
  requires: ['textEdit', 'hitAt'],
  invoker: {
    timing: 'immediate',
    run: (deps, params) => {
      // A double-click's gate is asked at its press, and its run opens the text there too, not wherever the
      // release drifted.
      const at = params?.press ?? params?.world;
      const hit = at ? deps.textEdit?.textAt(at) : null;
      if (hit) deps.textEdit!.startEdit(hit.id, { caret: hit.caret });
    },
  },
  enabled: (deps, at) => {
    if (!at || deps?.hitAt?.(at)?.doubleClick) return ActionDisabledReason.NotApplicable;
    return deps?.textEdit?.textAt(at) ? true : ActionDisabledReason.NotApplicable;
  },
});
