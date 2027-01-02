import type { PrefConditionFrom } from '@weasel-js/prefs';
import type { ListOption } from '@weasel-js/ui';
import s from './PrefConditionEditor.module.css';

/** What a picker calls an entry's fields and the prefs of the schema an editor is drawn over. */
export interface PrefPlaces {
  entry: string;
  over: string;
}

/**
 * The picker option for the pref at `at`, keyed `value`: its name, or its path when it has none, then where it is
 * read. A field of the entry is named as the entry's, so it reads apart from a root pref at the same path.
 */
export function prefOptionFor(value: string, at: { path: string; from?: PrefConditionFrom; over?: boolean }, name: string | undefined, places: PrefPlaces): ListOption {
  const { path, from } = at;
  const where = from === 'item' ? `this ${places.entry}: ${path}` : from === 'group' ? `this group: ${path}` : at.over ? `${places.over}: ${path}` : path;
  const named = name || path;
  return { value, label: <>{named} <span className={s.path}>{where}</span></>, textValue: `${named} ${where}` };
}
