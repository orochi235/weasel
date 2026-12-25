import type { SurfaceContribution } from '@weasel-js/core';
import { createEmitter, createPart } from '@weasel-js/registry';
import { type ActionsRegistry, actionBindings, type GestureBinding } from '@weasel-js/routing';
import { useSyncExternalStore } from 'react';

const requestsOn = createPart((_registry: ActionsRegistry) => ({
  count: 0,
  changes: createEmitter(),
}));

export function requestCameraPointer(registry: ActionsRegistry): () => void {
  const requests = requestsOn(registry);
  requests.count++;
  requests.changes.emit();
  return () => {
    requests.count--;
    requests.changes.emit();
  };
}

/** Whether a binding is reached through a press. A context menu is: beside the right click, the recognizer opens one
 *  on a long press from a pen or finger, and only while the pointer channel is on. */
function needsPress({ spec }: Pick<GestureBinding, 'spec'>): boolean {
  switch (spec.kind) {
    case 'contextMenu':
    case 'pointerDown':
    case 'drag':
    case 'click':
    case 'doubleClick':
    case 'longPress':
    case 'multiTouch':
    case 'multiTouchTap':
      return true;
    default:
      return false;
  }
}

export function useCameraPointerDemand(
  registry: ActionsRegistry,
  entries: ReadonlyMap<string, SurfaceContribution>,
): boolean {
  const requests = requestsOn(registry);
  const explicit = useSyncExternalStore(
    requests.changes.subscribe,
    () => requests.count > 0,
    () => false,
  );
  const hasPress = () => registry.list().some((action) => actionBindings(action).some(needsPress));
  const registered = useSyncExternalStore(registry.subscribe, hasPress, hasPress);
  return (
    explicit ||
    registered ||
    Array.from(entries.values()).some((entry) => entry.bindings?.some(needsPress))
  );
}
