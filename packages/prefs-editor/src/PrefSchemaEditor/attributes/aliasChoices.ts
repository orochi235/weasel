import { prefAliasTarget, type PrefAlias, type PrefLeaf } from '@weasel-js/prefs';
import type { PrefFieldChoice } from '@weasel-js/ui';
import { leafAt as schemaLeafAt, type SchemaRoot } from '@weasel-js/prefs/edit';

/** The fields of `schema` an alias's `of` may name: those that would leave the alias at each value path of `edited` showing a pref. */
export function aliasChoices(schema: SchemaRoot, edited: readonly string[], choices: readonly PrefFieldChoice[]): PrefFieldChoice[] {
  return choices.filter(({ path }) => {
    const pointed = { kind: 'alias', name: '', description: '', default: undefined, of: path } as PrefAlias;
    // Each alias read as it would be once pointed there, so one that would lead back to itself finds no target.
    const leafAt = (at: string): PrefLeaf | undefined => (edited.includes(at) ? pointed : schemaLeafAt(schema, at));
    return prefAliasTarget(pointed, leafAt) !== undefined;
  });
}
