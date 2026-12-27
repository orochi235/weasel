import type { DispatchRecordInput } from '@weasel-js/core/routing';
import { keyName } from './keyName';
import { heldMods, modLegends } from './modLegends';

/** Which modifier each modifier key's own press reports held: the press itself, not a chord. */
const PRESSED_MOD: ReadonlyMap<string, 'shift' | 'alt' | 'ctrl' | 'meta'> = new Map([
  ['Shift', 'shift'], ['Alt', 'alt'], ['Control', 'ctrl'], ['Meta', 'meta'],
]);

/** The modifiers an input held and the key it pressed, in chord order (`⇧ Space`), or `''` for neither. */
export function inputChord({ key, modifiers }: DispatchRecordInput): string {
  const own = key === undefined ? undefined : PRESSED_MOD.get(key);
  const held = own === undefined ? modifiers : { ...modifiers, [own]: false };
  return [...modLegends(heldMods(held)).map((legend) => legend.label), ...(key === undefined ? [] : [keyName(key)])].join(' ');
}
