import { expect, it } from 'vitest';
import type { FeaturePreset, Tool } from '@weasel-js/core';
import { BOX_TOOL as TOOL_21 } from '../21-surfaces/tools';
import { BOX_TOOL as TOOL_31 } from '../31-themes/tools';
import { BOX_TOOL as TOOL_32 } from '../32-editor/tools';
import { boxToolIn, type NewBoxPrefs } from './boxColors';
import { stoatPreset, stoatPresetFor } from './preset';

/** Preferences whose "New boxes" colors a test sets by hand. */
function prefsOf(fill: string, stroke: string) {
  const held = { 'newBox.fill': fill, 'newBox.stroke': stroke };
  const prefs: NewBoxPrefs = { get: (path) => held[path] };
  return { held, prefs };
}

/** The params a drag with `tool` would hand the insert now. */
function insertParams(tool: Tool): unknown {
  const params = tool.bindings?.find((binding) => binding.actionId === 'insert')?.opts?.params;
  return typeof params === 'function' ? params() : params;
}

it.each<[string, Tool]>([['21', TOOL_21], ['31', TOOL_31], ['32', TOOL_32]])(
  "passes the preferences' colors, read as each box is drawn, from step %s's box tool", (_step, plain) => {
    const { held, prefs } = prefsOf('#112233', '#445566');
    const tool = boxToolIn(plain, prefs);
    expect(insertParams(tool)).toEqual({ kind: 'box', fill: { color: '#112233' }, stroke: { color: '#445566' } });
    held['newBox.fill'] = '#aabbcc';
    expect(insertParams(tool)).toMatchObject({ fill: { color: '#aabbcc' } });
    // Everything else about the tool, its options and its other bindings among them, is as it was.
    expect({ ...tool, bindings: undefined }).toEqual({ ...plain, bindings: undefined });
    expect(tool.bindings).toHaveLength(plain.bindings!.length);
    expect(tool.bindings!.map((b) => b.spec)).toEqual(plain.bindings!.map((b) => b.spec));
  },
);

it("gives Stoat's preset the box tool that passes them, in place of the plain one", () => {
  const { prefs } = prefsOf('#112233', '#445566');
  const preset: FeaturePreset = stoatPresetFor(prefs);
  expect(preset.tools).toHaveLength(1);
  expect(insertParams(preset.tools![0] as Tool)).toMatchObject({ fill: { color: '#112233' } });
  expect({ ...preset, tools: undefined }).toEqual({ ...stoatPreset, tools: undefined });
});
