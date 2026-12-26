import { matchKey, matchSpec, type GestureSpec, type ModSpec } from '@weasel-js/gestures';

const PLAIN_ESCAPE = { key: 'Escape', code: 'Escape', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

const MODS: readonly (keyof ModSpec)[] = ['mod', 'ctrl', 'meta', 'alt', 'shift'];

/** Whether `spec` matches a plain Escape, in any phase: the keystroke an open keymap never offers its bindings,
 *  since it cancels a gesture in flight or closes the keymap. */
export function takesPlainEscape(spec: GestureSpec): boolean {
  if (spec.kind !== 'key' && spec.kind !== 'keyHeld') return false;
  const event = spec.kind === 'key' ? { ...PLAIN_ESCAPE, kind: spec.kind } : { ...PLAIN_ESCAPE, kind: spec.kind, phase: 'down' as const };
  return matchSpec(event, { ...spec, phase: undefined });
}

/**
 * What of `spec` can run inside a keymap: every keystroke it matches but the plain Escape, as specs, since one spec
 * cannot always say it. `[spec]` when it does not take plain Escape. Otherwise, `spec` less Escape in its `key` and its
 * `code`, while either still names a key (`{ key: 'Escape', code: 'KeyQ' }` is Q), and, for each modifier it marks
 * `'optional'`, Escape with that one modifier required (`Escape?shift` is Shift+Escape). Empty when only plain Escape
 * is left.
 */
export function withoutPlainEscape(spec: GestureSpec): GestureSpec[] {
  if ((spec.kind !== 'key' && spec.kind !== 'keyHeld') || !takesPlainEscape(spec)) return [spec];
  const { code: codes, mods, ...base } = spec;
  // Rebuilt from `spec`'s own kind and phase, so it is the spec kind it was.
  const make = (key: string | string[], code: string[], m: ModSpec | undefined): GestureSpec =>
    ({ ...base, key, ...(code.length > 0 ? { code } : {}), ...(m ? { mods: m } : {}) }) as GestureSpec;
  const key = [spec.key].flat().filter((k) => !matchKey(PLAIN_ESCAPE.key, k));
  const code = [codes ?? []].flat().filter((c) => c !== PLAIN_ESCAPE.code);
  const out: GestureSpec[] = [];
  if (key.length > 0 || code.length > 0) out.push(make(key, code, mods));
  for (const m of MODS) {
    if (mods?.[m] === 'optional') out.push(make(PLAIN_ESCAPE.key, [], { ...mods, [m]: true }));
  }
  return out;
}
