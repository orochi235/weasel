import { prefsToolOptionValues, type ToolOptionPrefsStore, type ToolOptionValues } from '@weasel-js/core';
import { drawPrefs } from './prefs';

const held = new WeakMap<object, ToolOptionValues>();

/** Draw's tool option values: each a pref under `tools.<owner>`, so they persist. The same one for each prefs store. */
export function drawToolOptionValues(prefs = drawPrefs()): ToolOptionValues {
  let values = held.get(prefs);
  if (!values) {
    values = prefsToolOptionValues(prefs as ToolOptionPrefsStore, 'tools');
    held.set(prefs, values);
  }
  return values;
}
