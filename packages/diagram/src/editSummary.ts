import type { SceneEditSummary } from '@weasel-js/core';

export function changedDiagramIds(summary: SceneEditSummary): Set<string> {
  return new Set([...summary.added, ...summary.removed, ...summary.posed, ...summary.reparented, ...summary.reordered, ...summary.dataChanged, ...summary.fieldsChanged]);
}
