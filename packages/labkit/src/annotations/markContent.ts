import {
  HistoryRestoreError,
  type SerializedHistoryEntry,
  type SerializedOp,
} from '@weasel-js/history';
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

/** A kit op's kind: an undo's inverse is held under `revert:` and the kind it takes back. */
const kindOf = (name: string): string => name.replace(/^revert:/, '');

/** `op` with every mark pose it carries passed through `to`. */
function restatedOp(op: SerializedOp, to: (pose: MarkPose) => MarkPose): SerializedOp {
  const args = op.args as Record<string, unknown>;
  switch (kindOf(op.name)) {
    case 'kit:add':
      return { ...op, args: { ...args, pose: to(args.pose as MarkPose) } };
    case 'kit:setPose':
      return {
        ...op,
        args: { ...args, from: to(args.from as MarkPose), to: to(args.to as MarkPose) },
      };
    case 'kit:remove': {
      const nodes = args.nodes as { pose: MarkPose }[];
      return { ...op, args: { ...args, nodes: nodes.map((n) => ({ ...n, pose: to(n.pose) })) } };
    }
    default:
      return op;
  }
}

/** Restate the poses `scene`'s undo and redo entries hold from content box `from` to `to`, so a step taken back
 *  after the box changes lands in the units the marks are now in. */
function rescaleHistory(scene: MarkScene, from: Size, to: Size): void {
  const saved = scene.serializeHistory();
  // A history holding an entry it cannot write out would lose that entry on the way back in.
  if (saved.droppedEntries > 0) return;
  if (saved.undoStack.length + saved.redoStack.length + (saved.branches?.length ?? 0) === 0) return;
  const pose = (p: MarkPose): MarkPose => rescaledPose(p, from, to);
  const entries = (list: readonly SerializedHistoryEntry[]): SerializedHistoryEntry[] =>
    list.map((e) => ({
      ...e,
      forwardOps: e.forwardOps.map((op) => restatedOp(op, pose)),
      baseOps: e.baseOps.map((op) => restatedOp(op, pose)),
    }));
  try {
    scene.restoreHistory({
      ...saved,
      undoStack: entries(saved.undoStack),
      redoStack: entries(saved.redoStack),
      ...(saved.branches
        ? { branches: saved.branches.map((b) => ({ ...b, entries: entries(b.entries) })) }
        : {}),
    });
  } catch (error) {
    // A strict restore that fails leaves the history as it was: its steps still land at the old scale.
    if (!(error instanceof HistoryRestoreError)) throw error;
    console.warn(
      '[labkit] a mark history holds an op it cannot rebuild, so its undo stays at the old content box',
      error.report,
    );
  }
}

/**
 * Put `scene`'s marks in content box `content` and record it as theirs, so each keeps its fractions of the box
 * through a change of resolution: poses recorded against another box are rescaled to it, and on the first box known
 * a legacy mark's vertices are settled against it, before any edit can move its pose. Outside the undo history: the
 * marks do not move, the units they are held in do, so the poses the history holds are restated to the new box too.
 * A box with no area changes nothing.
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
  if (was) rescaleHistory(scene, was, content);
}
