// What a form bound to one scope, one layer, or both says of each row: whether
// its value is set there, where it comes from, what lies behind it, what hides
// it, and what those below hold. Pure.

import { PREF_ELSE, type PrefLeaf } from '@weasel-js/prefs';
import type { PrefLayerRow, PrefScopeRow, PrefScopeValue, PrefsFormLayer, PrefsFormScope } from '@weasel-js/prefs/react';
import { deepEqual } from '@weasel-js/registry';
import { valueText } from '../schemaReads/valueText';

/** Where a name in a note goes when it is pressed. */
export type NoteTarget = { option: string | undefined } | { layer: string };

/** A piece of a note: words, a name that goes somewhere, or a menu of the names there was no room for. */
export type NotePart = string | { name: string; to: NoteTarget } | { more: readonly { name: string; to: NoteTarget; value?: string }[] };

/** What one row says. */
export interface RowNoteModel {
  /** What hides the value, where it comes from or what lies behind it, and what those below hold, a {@link NOTE_BREAK}
   *  between two of those. Empty for a row with nothing to say of them. */
  parts: readonly NotePart[];
  /** `parts` as text. */
  text: string;
  /** Why the layer takes no edit of the leaf, told by the control as the reason it is disabled. */
  reason?: string;
  /** Who locks it, where the reason is a lock. */
  lock?: NotePart;
  /** Whether the value is set at the form's own place. Absent for a leaf neither the scope nor the layer has a row for. */
  own?: boolean;
  /** A nearer layer's value is in force in place of the one shown. */
  unused?: boolean;
  /** The whole of what the row's reset is called; absent for `Reset {name}`. */
  reset?: string;
}

/** What parts one thing a note says from the next. */
export const NOTE_BREAK = ' · ';

const NAMED = 3;

/** The words of one part. */
export function partText(part: NotePart): string {
  if (typeof part === 'string') return part;
  return 'more' in part ? `${part.more.length} more` : part.name;
}

/** `names` as a sentence lists them. */
function listed(names: readonly (readonly NotePart[])[]): NotePart[] {
  return names.flatMap((name, i): NotePart[] => {
    if (i === 0) return [...name];
    if (i < names.length - 1) return [', ', ...name];
    return [names.length === 2 ? ' and ' : ', and ', ...name];
  });
}

/** What those below hold: `3 in a, 4 in b, and 5 in c`, or for a kind with no text for its value, `a and b differ`. */
function differing(pref: PrefLeaf, scope: PrefsFormScope, { differ }: PrefScopeRow): NotePart[] {
  if (differ.length === 0) return [];
  const texts = differ.map(({ value }) => valueText(pref, value));
  const isSaid = texts.every((text) => text !== undefined);
  const named = differ.map(({ option }: PrefScopeValue, i) => ({ name: nameOf(scope, option), to: toOption(option), ...(isSaid ? { value: texts[i]! } : {}) }));
  const rest = named.slice(NAMED);
  const each = named.slice(0, NAMED).map(({ value, ...name }): NotePart[] => (value === undefined ? [name] : [`${value} in `, name]));
  return [...listed([...each, ...(rest.length ? [[{ more: rest }]] : [])]), ...(isSaid ? [] : [differ.length === 1 ? ' differs' : ' differ'])];
}

const nameOf = (scope: PrefsFormScope, option: string): string => scope.label(option) ?? option;
const toOption = (option: string): NoteTarget => ({ option: option === PREF_ELSE ? undefined : option });
/** An option as a name to press, or for the form's own, which is nowhere else to go, as words. */
const optionPart = (scope: PrefsFormScope, option: string): NotePart =>
  (option === (scope.option ?? PREF_ELSE) ? nameOf(scope, option) : { name: nameOf(scope, option), to: toOption(option) });

/** `Shipped, ui`: the layer first, where there is one to name. */
const under = (layer: string | undefined, option: NotePart): NotePart[] => (layer === undefined ? [option] : [`${layer}, `, option]);

/** The origin of a value the row does not hold itself, and why the scope takes no edit of it. `behind` is the layer it comes
 *  from, where that is not the form's. */
function fromElsewhere(scope: PrefsFormScope | undefined, row: PrefScopeRow | undefined, behind: string | undefined, isLayered: boolean, supplies: boolean): NotePart[] {
  const plain = behind === undefined ? [] : [`from ${behind}`];
  if (!scope || !row) return plain;
  const { held, from } = row;
  if (held?.why === 'auto') return ['auto, from ', optionPart(scope, PREF_ELSE)];
  if (held?.why === 'selector') {
    const option = `${held.selector}: ${held.option}`;
    // The layer behind has a value for that option, or the schema does: the option only says why no edit can stay here.
    return isLayered && !supplies ? [...plain, ...(plain.length ? [NOTE_BREAK] : []), option] : [`from ${option}`];
  }
  if (held?.why === 'unlisted') return ['from ', ...under(behind, optionPart(scope, held.option))];
  return scope.option === undefined ? plain : ['from ', ...under(behind, optionPart(scope, from))];
}

/** What lies behind a value the row holds itself, and what the reset that uncovers it is called. */
function behindOwn(pref: PrefLeaf, shown: unknown, scope: PrefsFormScope | undefined, row: PrefScopeRow | undefined, layer: PrefLayerRow | undefined, own: string | undefined): { parts: NotePart[]; reset?: string } {
  const said = (value: unknown, where: readonly NotePart[]): NotePart[] => {
    const text = valueText(pref, value);
    if (text !== undefined) return [`${text} in `, ...where];
    return [deepEqual(value, shown) ? 'same as ' : 'differs from ', ...where];
  };
  const after = layer?.afterReset?.from;
  const behind = after?.layer === own ? undefined : after?.label;
  if (scope?.option !== undefined && row?.afterReset) {
    const { value, from, proposed } = row.afterReset;
    if (from !== scope.option) return { parts: said(value, under(behind, optionPart(scope, from))), reset: `Follow ${nameOf(scope, from)} again` };
    // The option itself again: what the schema gives it, or what a layer behind has for it.
    const text = valueText(pref, value);
    if (!proposed) return { parts: said(value, under(behind, nameOf(scope, from))), reset: `Follow ${behind ?? nameOf(scope, from)} again` };
    return { parts: [text === undefined ? `${deepEqual(value, shown) ? 'same as' : 'differs from'} the default` : `${text} by default`], ...(text === undefined ? {} : { reset: `Reset to ${text}` }) };
  }
  if (behind === undefined) return { parts: [] };
  return { parts: said(layer!.afterReset!.value, [behind]) };
}

/** The value in force in place of the one shown, and whose it is. */
function hiding(pref: PrefLeaf, over: PrefLayerRow['over']): NotePart[] {
  if (!over) return [];
  const text = valueText(pref, over.value);
  return [text === undefined ? 'not used: set in ' : `not used: ${text} in `, { name: over.label, to: { layer: over.layer } }];
}

/** Why `layer` takes no edit of a leaf it may hold. */
export function heldReason(layer: PrefsFormLayer | undefined, path: string): string | undefined {
  const held = layer?.rows.get(path)?.held;
  if (!layer || !held) return undefined;
  if (held.why === 'locked') return `locked by ${held.label ?? held.by}`;
  if (held.why === 'readOnly') return `${layer.label} can't be changed here`;
  return held.why === 'empty' ? `${layer.label} isn't open` : undefined;
}

/** What the row of the leaf `pref`, whose value lives at `path` and is shown as `value`, says in a form bound to `scope`,
 *  `layer`, or both. */
export function rowNoteAt(scope: PrefsFormScope | undefined, layer: PrefsFormLayer | undefined, path: string, pref: PrefLeaf, value: unknown): RowNoteModel {
  const at = scope?.rows.get(path);
  const kept = layer?.rows.get(path);
  if (!at && !kept) return { parts: [], text: '' };
  const reason = heldReason(layer, path);
  const held = kept?.held?.why === 'locked' ? kept.held : undefined;
  // A row the scope splits is its own only at the option; one it does not is the layer's to say.
  const holds = scope?.option !== undefined && at ? at.own : layer ? kept?.own === true : at?.own === true;
  // What a lock or another selector puts there is not the place's own, whatever it holds behind that.
  const own = holds && at?.held === undefined && !held;
  const behind = kept?.from?.layer === layer?.name ? undefined : kept?.from?.label;
  const supplies = kept?.from !== undefined && kept.from.layer === layer?.name;

  const set = own ? behindOwn(pref, value, scope, at, kept, layer?.name) : undefined;
  // A lock says where the value is from by itself.
  const origin = set ? set.parts : held ? [] : fromElsewhere(scope, at, behind, layer !== undefined, supplies);
  const parts = [hiding(pref, kept?.over), origin, scope && at ? differing(pref, scope, at) : []]
    .filter((each) => each.length > 0)
    .flatMap((each, i): NotePart[] => (i === 0 ? each : [NOTE_BREAK, ...each]));
  const locker = held && (held.label ?? held.by);
  return {
    parts,
    text: parts.map(partText).join(''),
    own,
    ...(kept?.over ? { unused: true } : {}),
    ...(reason === undefined ? {} : { reason }),
    ...(held ? { lock: held.nearer ? { name: locker!, to: { layer: held.by } } : locker! } : {}),
    ...(set?.reset === undefined ? {} : { reset: set.reset }),
  };
}
