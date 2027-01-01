import type { PrefGroup, PrefLeaf } from '@weasel-js/prefs-schema';
import { getOwn, setOwn } from '@weasel-js/registry';
import type { Action } from './action';

type Form = NonNullable<Action['params']>;

/** Each merged form's own and added forms, so merging the same form again changes nothing. */
const MERGED = new WeakMap<object, { own: Action['params']; added: Form }>();

function answer(action: Action | undefined, form: Action['params'], params: Readonly<Record<string, unknown>>): PrefGroup | null {
  if (!form) return null;
  return typeof form === 'function' ? form.call(action, params) : form;
}

type Child = PrefLeaf | PrefGroup;

const isGroup = (node: Child): node is PrefGroup => !('kind' in node) && typeof (node as { children?: unknown }).children === 'object';

/** `added` with `own` laid over it: `own`'s set fields, its name where it names itself, and the children of both,
 *  a group under one key in both merged the same way and any other `own` child replacing `added`'s. */
function groupWith(added: PrefGroup, own: PrefGroup): PrefGroup {
  // An empty name is no heading, and an unset field is no answer: neither replaces what `added` says.
  const set = Object.fromEntries(Object.entries(own).filter(([, v]) => v !== undefined)) as Partial<PrefGroup>;
  const children: Record<string, Child> = { ...added.children };
  for (const [key, child] of Object.entries(own.children)) {
    const under = getOwn(children, key);
    setOwn(children, key, under && isGroup(under) && isGroup(child) ? groupWith(under, child) : child);
  }
  return { ...added, ...set, name: own.name || added.name, children };
}

function withoutAs(group: PrefGroup): PrefGroup {
  const { as: _as, ...rest } = group;
  return rest;
}

/** `own` and `added` as one form for each run: `added`'s leaves, then `own`'s, an `own` leaf replacing the one
 *  `added` has under its key, named for `own` where it names itself. `null` for a run neither answers. A form
 *  that already holds `added` comes back as it is. */
export function formWith(own: Action['params'], added: Form): Form {
  for (let f: Action['params'] = own; f; f = MERGED.get(f)?.own) {
    if (MERGED.get(f)?.added === added) return own!;
  }
  const merged = function (this: Action | undefined, params: Readonly<Record<string, unknown>>): PrefGroup | null {
    const a = answer(this, own, params);
    const b = answer(this, added, params);
    if (!b) return a;
    // `added` may be drawn as a bar where it is declared (a tool's options row); the panel draws it as a form.
    const form = b.as === 'bar' ? withoutAs(b) : b;
    return a ? groupWith(form, a) : form;
  };
  MERGED.set(merged, { own, added });
  return merged;
}
