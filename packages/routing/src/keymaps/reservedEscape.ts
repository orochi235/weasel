import { matchKey, matchSpec, type GestureSpec } from '@weasel-js/gestures';

const PLAIN_ESCAPE = { key: 'Escape', code: 'Escape', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

/** Whether `spec` matches a plain Escape, in any phase: the keystroke an open keymap never offers its bindings,
 *  since it cancels a gesture in flight or closes the keymap. */
export function takesPlainEscape(spec: GestureSpec): boolean {
  if (spec.kind !== 'key' && spec.kind !== 'keyHeld') return false;
  const event = spec.kind === 'key' ? { ...PLAIN_ESCAPE, kind: spec.kind } : { ...PLAIN_ESCAPE, kind: spec.kind, phase: 'down' as const };
  return matchSpec(event, { ...spec, phase: undefined });
}

/** `spec` with the keys that can run it inside a keymap: itself, or without its plain Escape; `null` when it names
 *  no other key. */
export function withoutPlainEscape(spec: GestureSpec): GestureSpec | null {
  if ((spec.kind !== 'key' && spec.kind !== 'keyHeld') || !takesPlainEscape(spec)) return spec;
  const key = [spec.key].flat().filter((k) => !matchKey(PLAIN_ESCAPE.key, k));
  return key.length > 0 ? { ...spec, key } : null;
}
