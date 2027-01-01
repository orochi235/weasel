/**
 * The entries an action contributes to a bar, menu or palette — one per
 * variant, or the action itself when it declares none.
 */
import type { IconSpec } from '@weasel-js/icons';
import type { Grade } from '@weasel-js/registry';
import type { Action, ActionVariant } from './action';

const NO_TAGS: readonly string[] = Object.freeze([]);

/** The key of the entry `variant` of the action `id` contributes: `id:variant`, a `:` in the variant's part written `~1`
 *  and a `~` written `~0`, so the last colon always parts the two. */
export function variantItemKey(id: string, variant: string): string {
  return `${id}:${variant.replace(/[~:]/g, (c) => (c === ':' ? '~1' : '~0'))}`;
}

/** The action id in `key` when it is a {@link variantItemKey}, or `undefined` for one with no variant part. */
export function variantOwnerId(key: string): string | undefined {
  const colon = key.lastIndexOf(':');
  return colon > 0 ? key.slice(0, colon) : undefined;
}

/** One renderable entry: an action, optionally with params. */
export interface ActionItem {
  /** `action.id`, or `action.id:variant.key`, with a `:` in the variant's key written `~1` and a `~` written `~0`:
   *  unique across a registry unless another action is registered under that very id, which a menu row naming it warns
   *  of in dev. */
  key: string;
  action: Action;
  label: string;
  icon?: IconSpec;
  /** The variant's, else the action's. */
  description?: string;
  /** The variant's, else the action's. */
  grade?: Grade;
  /** Display text for the shortcut: the variant's, else the action's. Absent, a surface shows the bindings
   *  `actionShortcuts` finds for `params` (`actionItemShortcuts`). */
  shortcut?: string;
  /** The action's tags, then the variant's own. */
  tags: readonly string[];
  /** What to pass to `trigger(action.id, params)`; absent for a plain action. */
  params?: Readonly<Record<string, unknown>>;
}

/** Expand `action` into the entries a surface renders. An ongoing action has
 *  none unless it carries settings: `trigger` cannot start a drag, so a button
 *  for one would do nothing, but its settings form opens it with `begin`. An
 *  action with no invoker has none. */
export function actionItems(action: Action): ActionItem[] {
  const timing = action.invoker?.timing;
  if (timing !== 'immediate' && !(timing === 'ongoing' && action.settings)) return [];
  if (!action.variants?.length) {
    return [{ key: action.id, action, label: action.label, icon: action.icon, tags: action.tags ?? NO_TAGS, ...shown(action) }];
  }
  return action.variants.map((v) => ({
    key: variantItemKey(action.id, v.key),
    action,
    label: v.label,
    icon: v.icon ?? action.icon,
    tags: v.tags ? [...(action.tags ?? NO_TAGS), ...v.tags] : action.tags ?? NO_TAGS,
    params: v.params,
    ...shown(action, v),
  }));
}

/** The description, grade and shortcut text an entry shows, each only when set. */
function shown(action: Action, v?: ActionVariant): Pick<ActionItem, 'description' | 'grade' | 'shortcut'> {
  const description = v?.description ?? action.description;
  const grade = v?.grade ?? action.grade;
  const shortcut = v?.shortcut ?? action.shortcut;
  return {
    ...(description === undefined ? {} : { description }),
    ...(grade === undefined ? {} : { grade }),
    ...(shortcut === undefined ? {} : { shortcut }),
  };
}

const UNSEGMENTED_SCRIPT = /\p{Script_Extensions=Han}|\p{Script_Extensions=Hiragana}|\p{Script_Extensions=Katakana}|\p{Script_Extensions=Thai}|\p{Script_Extensions=Lao}|\p{Script_Extensions=Khmer}|\p{Script_Extensions=Myanmar}/u;
const normalizeTitle = (s: string) => s.normalize('NFC').toLowerCase().replaceAll('ß', 'ss').replaceAll('ς', 'σ');
const titleWords = (s: string) => s.match(/[\p{L}\p{M}\p{N}\p{S}#&]+/gu) ?? [];

/** How a palette titles `item`: a variant reads as its action's
 *  label and its own ("New: A4"), unless its label already holds the action's
 *  as whole words ("Zoom In", "Reset Zoom") or in text written without word spaces. */
export function actionItemTitle(item: ActionItem): string {
  if (item.key === item.action.id) return item.label;
  const head = normalizeTitle(item.action.label);
  const label = normalizeTitle(item.label);
  const words = titleWords(head);
  const variantWords = titleWords(label);
  if (words.length === 1 && UNSEGMENTED_SCRIPT.test(head) && label.includes(head)) return item.label;
  for (let i = 0; words.length > 0 && i + words.length <= variantWords.length; i++) {
    if (words.every((word, j) => variantWords[i + j] === word)) return item.label;
  }
  return `${item.action.label}: ${item.label}`;
}
