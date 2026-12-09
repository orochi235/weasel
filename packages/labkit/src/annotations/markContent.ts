import type { MarkPose, MarkScene } from './markScenes';
import { settledMarkData } from './markShape';

type Size = { width: number; height: number };

/** Where a mark scene records the content box its poses are in. */
const BOX_KEY = 'labkit:content';

const hasArea = (s: Size): boolean => s.width > 0 && s.height > 0;

/** The content box `scene`'s poses are in, as `fitMarksToContent` last recorded it: undefined until it has known
 *  one. */
export function sceneBoxOf(scene: MarkScene): Size | undefined {
  return scene.doc.get<Size>(BOX_KEY);
}

/** `pose` restated from content box `from` to `to`, its rotation and the rest kept. */
export function rescaledPose(pose: MarkPose, from: Size, to: Size): MarkPose {
  const sx = to.width / from.width;
  const sy = to.height / from.height;
  if (sx === 1 && sy === 1) return pose;
  return {
    ...pose,
    x: pose.x * sx,
    y: pose.y * sy,
    width: pose.width * sx,
    height: pose.height * sy,
  };
}

/**
 * Put `scene`'s marks in content box `content` and record it as theirs, so each keeps its fractions of the box
 * through a change of resolution: poses recorded against another box are rescaled to it, and on the first box known
 * a legacy mark's vertices are settled against it, before any edit can move its pose. Outside the undo history: the
 * marks do not move, the units they are held in do. A box with no area changes nothing.
 */
export function fitMarksToContent(scene: MarkScene, content: Size): void {
  if (!hasArea(content)) return;
  const was = sceneBoxOf(scene);
  if (was && was.width === content.width && was.height === content.height) return;
  scene.untracked(() => {
    for (const node of scene.renderOrderNodes()) {
      const pose = was ? rescaledPose(node.pose, was, content) : node.pose;
      if (pose !== node.pose) scene.setPose(node.id, pose);
      const data = settledMarkData(node.data, pose, content);
      if (data !== node.data) scene.update(node.id, { data });
    }
    scene.doc.set(BOX_KEY, { width: content.width, height: content.height });
  });
}
