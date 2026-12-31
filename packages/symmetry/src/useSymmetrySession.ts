import { pageNodeOf } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { useLayoutEffect, useMemo, useState } from 'react';
import { createSymmetry, type SymmetryController } from './controller';
import { isSymmetryGroup } from './group';
import type { SymmetrySpec } from './kinds';

/** Where {@link useSymmetrySession} makes a group: at the center of this rect, under the page node `id` names
 *  when it is one of the scene's pages. A `PlacedPage` is one. */
export interface SymmetrySessionPage {
  id?: string;
  x?: number;
  y?: number;
  width: number;
  height: number;
}

/** What {@link useSymmetrySession} returns. */
export interface SymmetrySession {
  /** The controller over the scene. Mount its `contribution` on the canvas. */
  controller: SymmetryController;
  /** The group being drawn into, or `null` while the session is off. */
  held: NodeId | null;
  /** Turns the session on into the scene's first top-level group, or one made at the page's center, or off. */
  toggle(): void;
  /** Draw into the symmetry group `id`, or turn the session off for `null` or an id that names no symmetry group in
   *  the scene now. Makes no group, as `toggle` may; for putting back a session taken before. */
  hold(id: NodeId | null): void;
}

/** Whether `parent` is the top of the document: no node, or a page. */
const atTop = (scene: SymmetryController['scene'], parent: NodeId | null) => parent == null || scene.get(parent)?.page !== undefined;

/** The scene's first top-level symmetry group, so a reopened document draws into the one it saved. */
function existingGroup(ctrl: SymmetryController): NodeId | null {
  const node = ctrl.scene.renderOrderNodes().find((n) => atTop(ctrl.scene, n.parent) && isSymmetryGroup(ctrl.scene, n.id));
  return node?.id ?? null;
}

/**
 * Live symmetry switched on and off as session state, which Undo and Redo never move. On, every tool draws into
 * one top-level symmetry group, held while it exists, and `spec` sets that group's kind and angle. The session
 * turns off when that group leaves the scene: an Undo past its making, a delete of it or its page, or the scene
 * replaced. `spec` is read by its kind and angle, so a fresh object with the same two changes nothing.
 * Turning it off stops drawing into the group, whose copies stay.
 */
export function useSymmetrySession(
  scene: SymmetryController['scene'], spec: Pick<SymmetrySpec, 'kind' | 'angle'>, page: SymmetrySessionPage,
): SymmetrySession {
  const { kind, angle } = spec;
  const [session, setSession] = useState<{ scene: typeof scene; id: NodeId } | null>(null);
  const held = session?.scene === scene ? session.id : null;
  if (session !== null && session.scene !== scene) setSession(null);
  const controller = useMemo(() => createSymmetry(scene), [scene]);

  useLayoutEffect(() => {
    if (held === null) return undefined;
    return scene.subscribe(() => {
      if (controller.read(held) === null) setSession(null);
    });
  }, [scene, controller, held]);

  useLayoutEffect(() => {
    const id = held !== null && controller.read(held) !== null ? held : null;
    controller.setActive(id);
    if (id === null || scene.isLocked(id)) return;
    const current = controller.read(id)!.spec;
    if (current.kind !== kind || current.angle !== angle) controller.update(id, { spec: { kind, angle } });
  }, [scene, controller, held, kind, angle]);

  const toggle = () => {
    if (held !== null) {
      setSession(null);
      return;
    }
    const center = { x: (page.x ?? 0) + page.width / 2, y: (page.y ?? 0) + page.height / 2 };
    const parent = page.id === undefined ? null : pageNodeOf(scene, page.id);
    setSession({ scene, id: existingGroup(controller) ?? controller.create({ center, symmetry: { kind, angle }, parent }) });
  };
  const hold = (id: NodeId | null) => setSession(id !== null && controller.read(id) !== null ? { scene, id } : null);
  return { controller, held, toggle, hold };
}
