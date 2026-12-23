import { matchSpec, type GestureSpec } from '@weasel-js/gestures';

const PLAIN_ESCAPE = { key: 'Escape', code: 'Escape', altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };

/** Whether `spec` matches a plain Escape, in any phase: the keystroke an open keymap never offers its bindings,
 *  since it cancels a gesture in flight or closes the keymap. */
export function takesPlainEscape(spec: GestureSpec): boolean {
  if (spec.kind !== 'key' && spec.kind !== 'keyHeld') return false;
  const event = spec.kind === 'key' ? { ...PLAIN_ESCAPE, kind: spec.kind } : { ...PLAIN_ESCAPE, kind: spec.kind, phase: 'down' as const };
  return matchSpec(event, { ...spec, phase: undefined });
}
