import type { FeaturePreset } from '@weasel-js/core';
import { expect, it } from 'vitest';
import { MARK_FEATURES } from './markTools';

/** Every action id a preset list brings, through its includes. */
function actionIds(presets: readonly FeaturePreset[]): string[] {
  return presets.flatMap((p) => [
    ...(p.actions ?? []).map((a) => a.id),
    ...actionIds(p.includes ?? []),
  ]);
}

it('mounts no group or ungroup in a pane, which has no mark to group into', () => {
  const ids = actionIds(MARK_FEATURES);
  expect(ids).not.toContain('group');
  expect(ids).not.toContain('ungroup');
  expect(ids).toContain('clipboard.pasteEvent');
});
