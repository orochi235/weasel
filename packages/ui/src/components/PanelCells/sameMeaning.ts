import { isPrefLeaf, type PrefLeaf, type PrefSection } from '@weasel-js/prefs';
import { deepEqual, isPlainObject, setOwn } from '@weasel-js/registry';

/** A leaf's fields that say only how it is drawn and when, never what a value at it reads as or may be. `readout` is
 *  not one: it says whether the value takes edits and resets. */
const LOOKS = new Set([
  'name', 'description', 'icon', 'short', 'pair', 'block', 'heading', 'hidden', 'showIf', 'enableIf', 'activeIf',
  'disabledReason', 'placeholder', 'control', 'tags', 'meta', 'access',
]);
/** An option's, likewise. */
const OPTION_LOOKS = new Set(['label', 'description', 'icon', 'short', 'ramp', 'disabledReason']);

const strip = (o: Record<string, unknown>, looks: ReadonlySet<string>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(o).filter(([key]) => !looks.has(key)));

/** An object's fields by key, sections dissolved: a section only lays fields out, adding nothing to their paths. */
function membersMeaning(members: PrefSection['members'], out: Record<string, unknown> = {}): Record<string, unknown> {
  for (const [key, member] of Object.entries(members)) {
    if (isPrefLeaf(member)) setOwn(out, key, leafMeaning(member));
    else membersMeaning(member.members, out);
  }
  return out;
}

function leafMeaning(leaf: PrefLeaf): Record<string, unknown> {
  const out = strip(leaf as unknown as Record<string, unknown>, LOOKS);
  const { children, item, options, variants } = out;
  if (isPlainObject(children)) out.children = membersMeaning(children as PrefSection['members']);
  if (isPlainObject(item)) out.item = leafMeaning(item as unknown as PrefLeaf);
  if (isPlainObject(variants)) {
    out.variants = Object.fromEntries(Object.entries(variants).map(([key, variant]) =>
      [key, isPlainObject(variant) ? leafMeaning(variant as unknown as PrefLeaf) : variant]));
  }
  if (Array.isArray(options)) out.options = options.map((o) => (isPlainObject(o) ? strip(o, OPTION_LOOKS) : o));
  return out;
}

/** Whether a value at `a` and one at `b` read, bound, and reset alike: the two differ at most in how they are drawn. */
export const sameMeaning = (a: PrefLeaf, b: PrefLeaf): boolean =>
  a === b || deepEqual(leafMeaning(a), leafMeaning(b), { undefinedAsAbsent: true });
