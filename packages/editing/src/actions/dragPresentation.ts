import type { NodeId } from '@weasel-js/core';
import type { BehaviorResult } from '@weasel-js/core/engine';
import type { CursorSpec } from '@weasel-js/cursor';
import type { OngoingOverlay } from '@weasel-js/routing';

export function dragPresentation() {
  return { opaque: new Set<NodeId>(), overlays: [] as OngoingOverlay[], cursor: undefined as CursorSpec | undefined };
}

export function foldDragPresentation(frame: ReturnType<typeof dragPresentation>, result: BehaviorResult<unknown>): void {
  if (result.opaque) for (const id of result.opaque) frame.opaque.add(id as NodeId);
  if (result.overlays) frame.overlays.push(...result.overlays);
  if (result.cursor !== undefined) frame.cursor = result.cursor;
}
