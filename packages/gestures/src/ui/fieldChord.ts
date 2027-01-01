import { typedWithAltGraph, type AltGraphPress } from './altGraph';

/**
 * True for a keystroke in a text field that a binding may still take, as the gesture dispatcher offers it to `inFields`
 * bindings: a chord with Ctrl or Cmd, or a function key, which a field has no use for. Any other key, AltGr's
 * included, is typing.
 */
export function fieldChord(e: AltGraphPress & { metaKey: boolean }): boolean {
  return e.metaKey || (e.ctrlKey && !typedWithAltGraph(e)) || /^F(?:[1-9]|1\d|2[0-4])$/.test(e.key);
}
