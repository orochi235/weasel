import { type Tool } from '@weasel-js/core';
import { bindAction } from '@weasel-js/routing';

/** The "New boxes" colors, read from Stoat's preferences, whichever step's schema the store is over. */
export interface NewBoxPrefs {
  get(path: 'newBox.fill' | 'newBox.stroke'): string;
}

/** `tool`, Stoat's box tool, passing the "New boxes" colors in `prefs` as each box is drawn, as the insert's `fill`
 *  and `stroke` params: a rerun of the draw paints in the colors it recorded, not in preferences changed since. */
export function boxToolIn(tool: Tool, prefs: NewBoxPrefs): Tool {
  const params = () => ({
    kind: 'box', fill: { color: prefs.get('newBox.fill') }, stroke: { color: prefs.get('newBox.stroke') },
  });
  return {
    ...tool,
    bindings: tool.bindings?.map((binding) => (
      binding.actionId === 'insert' ? bindAction(binding.spec, 'insert', { id: binding.opts?.id, params }) : binding
    )),
  };
}
