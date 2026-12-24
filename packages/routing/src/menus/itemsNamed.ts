import { createWarnOnce } from '@weasel-js/registry';
import type { Action } from '../interactions/actions/action';
import { actionItems, variantOwnerId, type ActionItem } from '../interactions/actions/actionItems';

/** The items a registry key names: an action's (one per variant), or the one
 *  variant `id:variant` picks. */
export function itemsNamed(byId: ReadonlyMap<string, Action>, name: string): ActionItem[] {
  const action = byId.get(name);
  const variant = variantNamed(byId, name);
  if (!action) return variant;
  if (variant.length) {
    warnCollision(`weasel: menu row "${name}" names both an action and a variant of "${variant[0]!.action.id}"; the action wins. Rename one.`, name);
  }
  return actionItems(action);
}

const warnCollision = createWarnOnce();

/** The variant `name` picks as `id:variant`. */
function variantNamed(byId: ReadonlyMap<string, Action>, name: string): ActionItem[] {
  const owner = byId.get(variantOwnerId(name) ?? '');
  return owner ? actionItems(owner).filter((it) => it.key === name) : [];
}
