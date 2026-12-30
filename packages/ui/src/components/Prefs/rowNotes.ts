// What a form bound to one scope, one layer, or both says of each row: where
// its value comes from, what a reset leaves, and who differs. Pure.

import { PREF_ELSE, type PrefLeaf } from '@weasel-js/prefs';
import type { PrefLayerRow, PrefScopeRow, PrefsFormLayer, PrefsFormScope } from '@weasel-js/prefs/react';
import { valueText } from './valueText';

/** Where a name in a note goes when it is pressed. */
export type NoteTarget = { option: string | undefined } | { layer: string };

/** A piece of a note: words, a name that goes somewhere, or a menu of the names there was no room for. */
export type NotePart = string | { name: string; to: NoteTarget } | { more: readonly { name: string; to: NoteTarget }[] };

/** What one row says. */
export interface RowNoteModel {
  /** Where the value comes from, what hides it, and who differs. Empty for a row with nothing to say of those. */
  parts: readonly NotePart[];
  /** `parts` as text. */
  text: string;
  /** Why the layer takes no edit of the leaf, told by the control as the reason it is disabled. */
  reason?: string;
  /** The reason is a lock. */
  locked?: boolean;
  /** The row reads a value that is set somewhere else. */
  follows: boolean;
  /** The whole of what the row's reset is called; absent for `Reset {name}`. */
  reset?: string;
}

const NAMED = 3;

/** The words of one part. */
export function partText(part: NotePart): string {
  if (typeof part === 'string') return part;
  return 'more' in part ? `${part.more.length} more` : part.name;
}

/** `names` as a sentence lists them. */
function listed(names: readonly NotePart[]): NotePart[] {
  return names.flatMap((name, i): NotePart[] => {
    if (i === 0) return [name];
    if (i < names.length - 1) return [', ', name];
    return [names.length === 2 ? ' and ' : ', and ', name];
  });
}

/** Who below holds a value of their own. */
function differing(scope: PrefsFormScope, { differ }: PrefScopeRow): NotePart[] {
  if (differ.length === 0) return [];
  const names = differ.map((option) => ({ name: nameOf(scope, option), to: toOption(option) }));
  const rest = names.slice(NAMED);
  return [...listed([...names.slice(0, NAMED), ...(rest.length ? [{ more: rest }] : [])]), differ.length === 1 ? ' differs' : ' differ'];
}

const nameOf = (scope: PrefsFormScope, option: string): string => scope.label(option) ?? option;
const toOption = (option: string): NoteTarget => ({ option: option === PREF_ELSE ? undefined : option });

/** Where a row's value comes from, and why the scope takes no edit of it. */
interface Origin {
  parts: NotePart[];
  follows: boolean;
}

/** `Shipped, ui`: the layer first, where there is one to name. */
const under = (layer: string | undefined, option: NotePart): NotePart[] => (layer === undefined ? [option] : [`${layer}, `, option]);

/** The origin of a value the row does not hold itself. `behind` is the layer it comes from, where that is not the form's. */
function fromElsewhere(scope: PrefsFormScope | undefined, row: PrefScopeRow | undefined, behind: string | undefined, isLayered: boolean, supplies: boolean): Origin {
  const plain: Origin = behind === undefined ? { parts: [], follows: false } : { parts: [`from ${behind}`], follows: true };
  if (!scope || !row) return plain;
  const { held, from } = row;
  if (held?.why === 'auto') return { parts: [`auto, from ${nameOf(scope, PREF_ELSE)}`], follows: false };
  if (held?.why === 'selector') {
    const option = `${held.selector}: ${held.option}`;
    // The layer behind has a value for that option, or the schema does: the option only says why no edit can stay here.
    if (isLayered && !supplies) return { parts: [...plain.parts, ...(plain.parts.length ? [' · '] : []), option], follows: false };
    return { parts: [`from ${option}`], follows: false };
  }
  if (held?.why === 'unlisted') {
    return { parts: ['from ', ...under(behind, { name: nameOf(scope, held.option), to: toOption(held.option) })], follows: true };
  }
  if (scope.option === undefined) return plain;
  return { parts: ['from ', ...under(behind, nameOf(scope, from))], follows: true };
}

/** What lies behind a value the row holds itself, and what the reset that uncovers it is called. */
function behindOwn(pref: PrefLeaf, scope: PrefsFormScope | undefined, row: PrefScopeRow | undefined, layer: PrefLayerRow | undefined, own: string | undefined): { parts: NotePart[]; reset?: string } {
  const said = (name: string, value: unknown): string => {
    const text = valueText(pref, value);
    return text === undefined ? name : `${name}: ${text}`;
  };
  const after = layer?.afterReset?.from;
  const behind = after === own ? undefined : after;
  if (scope?.option !== undefined && row?.afterReset) {
    const { value, from, proposed } = row.afterReset;
    const name = nameOf(scope, from);
    const text = proposed && from === scope.option ? valueText(pref, value) : undefined;
    const reset = proposed && from === scope.option ? (text === undefined ? undefined : `Reset to ${text}`) : `Follow ${name} again`;
    return { parts: [said(behind === undefined ? name : `${behind}, ${name}`, value)], ...(reset === undefined ? {} : { reset }) };
  }
  if (behind === undefined) return { parts: [] };
  return { parts: [said(behind, layer!.afterReset!.value)] };
}

/** Why `layer` takes no edit of a leaf it may hold. */
export function heldReason(layer: PrefsFormLayer | undefined, path: string): string | undefined {
  const held = layer?.rows.get(path)?.held;
  if (!layer || !held) return undefined;
  if (held.why === 'locked') return `locked by ${held.label ?? held.by}`;
  if (held.why === 'readOnly') return `${layer.label} can't be changed here`;
  return held.why === 'empty' ? `${layer.label} isn't open` : undefined;
}

/** What the row of the leaf `pref`, whose value lives at `path`, says in a form bound to `scope`, `layer`, or both. */
export function rowNoteAt(scope: PrefsFormScope | undefined, layer: PrefsFormLayer | undefined, path: string, pref: PrefLeaf): RowNoteModel {
  const at = scope?.rows.get(path);
  const kept = layer?.rows.get(path);
  const reason = heldReason(layer, path);
  const locked = kept?.held?.why === 'locked';
  // A row the scope splits is its own only at the option; one it does not is the layer's to say.
  const isOwn = scope?.option !== undefined && at ? at.own : layer ? kept?.own === true : at?.own === true;
  const behind = kept?.from === layer?.label ? undefined : kept?.from;
  const supplies = kept?.from !== undefined && kept.from === layer?.label;
  const isHeld = at?.held !== undefined;

  const own = isOwn && !isHeld ? behindOwn(pref, scope, at, kept, layer?.label) : undefined;
  // A lock says where the value is from by itself.
  const origin: Origin = own ? { parts: own.parts, follows: false } : locked ? { parts: [], follows: false } : fromElsewhere(scope, at, behind, layer !== undefined, supplies);
  const over: NotePart[] = [];
  if (kept?.over) {
    const text = valueText(pref, kept.over.value);
    over.push({ name: kept.over.label, to: { layer: kept.over.layer } }, ...(text === undefined ? [] : [` uses ${text}`]));
  }
  const parts = [origin.parts, over, scope && at ? differing(scope, at) : []]
    .filter((each) => each.length > 0)
    .flatMap((each, i): NotePart[] => (i === 0 ? each : [' · ', ...each]));
  return {
    parts,
    text: parts.map(partText).join(''),
    follows: origin.follows,
    ...(reason === undefined ? {} : { reason }),
    ...(locked ? { locked } : {}),
    ...(own?.reset === undefined ? {} : { reset: own.reset }),
  };
}
