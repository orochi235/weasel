import { createArrivalWindow } from './arrivalWindow';
import type { Node, SceneArrivalHandler } from '../types';
import type { NodeId } from '@weasel-js/routing';

export function stagedArrivalWindow(
  get: (id: NodeId) => Node<unknown, string, unknown> | undefined,
  layoutPass: SceneArrivalHandler<unknown>,
) {
  const window = createArrivalWindow({
    nodes: { get, has: (id: NodeId) => get(id) !== undefined },
    layoutPass,
    recordsBareEdits: () => false,
    writePose: () => {},
    refuses: () => false,
    locksLifted: () => false,
  });
  window.layoutDeclared();
  window.open(true);
  return window;
}
