import { useEffect } from 'react';
import { HOME_VIEW, fitViewToPage, type Scene, type SceneCanvasApi } from '@weasel-js/core';
import { defineAction, type Action, type NodeId } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { icon } from '../../icons.gen';
import type { StoatLayer, StoatData } from '../09-actions/model';
import { canRecolor, recolor } from './edits';
import { openFromFile, saveToFile } from './file';
import { CANVAS, PAGE } from '../03-view/page';
import { MOVE_STEP, canMoveDown } from '../05-tree/reach';
import { zoomWithin } from '../03-view/zoomWithin';

/** How far the zoom commands may zoom: 25% to 400%. */
const ZOOM_LIMITS = { min: 0.25, max: 4 };
/** How far one "Turn group" turns it: 15 degrees. */
const TURN = Math.PI / 12;

interface CommandsOf {
  scene: Scene<StoatData, StoatLayer>;
  /** The canvas whose view the View commands set, once it has mounted. */
  canvas: SceneCanvasApi | null;
  /** The group "Move group" and "Turn group" write to. */
  group: NodeId;
  /** Where Open reports what it did, for the status line. */
  report: (status: string) => void;
  onOpen: () => void;
}

/** Stoat's own commands, each an action: the menu bar's rows and the toolbar's buttons name them by id, and neither
 *  holds a click handler. One with a glyph is drawn by it on the toolbar. */
function commandsOf({ scene, canvas, group, report, onOpen }: CommandsOf): Action[] {
  // The zoom commands zoom about the canvas's center.
  const zoomBy = (factor: number) => canvas?.setView((view) => (
    zoomWithin(view, { x: CANVAS.width / 2, y: CANVAS.height / 2 }, factor, ZOOM_LIMITS)
  ));
  // One write to the group's pose moves or turns everything in it. Ungrouping it removes the group and locking it
  // freezes it, and these refuse.
  const canPoseGroup = () => {
    if (scene.get(group)?.kind !== 'group') return 'The group is gone';
    return !scene.isLocked(group) || 'The group is locked';
  };
  const poseGroup = (label: string, change: (pose: NonNullable<ReturnType<typeof scene.get>>['pose']) => object) => {
    if (canPoseGroup() !== true) return;
    const pose = scene.get(group)!.pose;
    scene.batch(label, () => scene.setPose(group, { ...pose, ...change(pose) }));
  };
  // A move that would take the group past where the view can pan is refused, so it can always be found again.
  const canMoveGroup = () => {
    const posable = canPoseGroup();
    if (posable !== true) return posable;
    return canMoveDown(scene, group) || 'Moving the group further would take it out of view';
  };
  return [
    defineAction({
      id: 'stoat.save', label: 'Save', icon: icon('ui:save'),
      invoker: { timing: 'immediate', run: () => saveToFile(scene) },
    }),
    defineAction({
      id: 'stoat.open', label: 'Open', icon: icon('ui:open'),
      invoker: { timing: 'immediate', run: () => void openFromFile(scene, onOpen).then((status) => { if (status !== null) report(status); }) },
    }),
    defineAction({
      id: 'stoat.zoomIn', label: 'Zoom in', icon: icon('ui:zoomIn'),
      invoker: { timing: 'immediate', run: () => zoomBy(1.25) },
    }),
    defineAction({
      id: 'stoat.zoomOut', label: 'Zoom out', icon: icon('ui:zoomOut'),
      invoker: { timing: 'immediate', run: () => zoomBy(1 / 1.25) },
    }),
    defineAction({
      id: 'stoat.fitPage', label: 'Fit page', icon: icon('ui:fit'),
      invoker: { timing: 'immediate', run: () => canvas?.setView((view) => fitViewToPage(PAGE, CANVAS, view) ?? view) },
    }),
    defineAction({
      id: 'stoat.actualSize', label: '100%', icon: icon('ui:reset'),
      invoker: { timing: 'immediate', run: () => canvas?.setView(HOME_VIEW) },
    }),
    defineAction({
      id: 'stoat.recolor', label: 'Recolor',
      invoker: { timing: 'immediate', run: () => recolor(scene) },
      enabled: () => canRecolor(scene),
    }),
    defineAction({
      id: 'stoat.moveGroup', label: 'Move group',
      invoker: {
        timing: 'immediate',
        run: () => { if (canMoveGroup() === true) poseGroup('Move group', (pose) => ({ y: pose.y + MOVE_STEP })); },
      },
      enabled: canMoveGroup,
    }),
    defineAction({
      id: 'stoat.turnGroup', label: 'Turn group',
      invoker: { timing: 'immediate', run: () => poseGroup('Turn group', (pose) => ({ rotation: (pose.rotation ?? 0) + TURN })) },
      enabled: canPoseGroup,
    }),
  ];
}

/** Registers Stoat's commands for the component's lifetime, and again when the canvas they act on mounts. */
export function useCommands({ scene, canvas, group, report, onOpen }: CommandsOf): void {
  const registry = useActionsRegistry();
  useEffect(() => {
    if (!registry) return;
    const disposers = commandsOf({ scene, canvas, group, report, onOpen }).map((action) => registry.register(action));
    return () => disposers.forEach((dispose) => { dispose(); });
  }, [registry, scene, canvas, group, report, onOpen]);
}
