import type { EventModifiers } from './inputEvent';
import { matchKeyEvent, matchModifiers } from './match';
import { isApplePlatform } from './platform';

/** Which history step `e` asks for: Mod+Z undoes, Shift+Mod+Z and Mod+Y redo, on any layout. `null` for anything else. Takes a
 *  React keyboard event as readily as a DOM one. */
export function historyKey(e: EventModifiers & { key: string; code?: string }, apple = isApplePlatform()): 'undo' | 'redo' | null {
  if (matchKeyEvent(e, 'z', apple) && matchModifiers(e, { mod: true }, apple)) return 'undo';
  if (matchKeyEvent(e, 'z', apple) && matchModifiers(e, { mod: true, shift: true }, apple)) return 'redo';
  if (matchKeyEvent(e, 'y', apple) && matchModifiers(e, { mod: true }, apple)) return 'redo';
  return null;
}
