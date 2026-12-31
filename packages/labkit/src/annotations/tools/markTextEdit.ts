/**
 * Editing a text mark's words in place. A pane paints into the lab's shared buffer (`paintInto`), where the canvas's
 * own editor does not mount, and a mark keeps its words in `title`, where text-tools reads `data.text`. So the pane
 * mounts its own `useSceneTextEdit` over its scene, projecting `title` as the node's one plain string, and publishes
 * it as the `textEdit` dep from inside its `<SceneCanvas>` (`MarkTextEditDep`), which the text tool's click and a new
 * empty text mark open through.
 */
import type { InsertedNode, Scene } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { useLatest } from '@weasel-js/react';
import type { DrawCommand } from '@weasel-js/renderer';
import { useDepSource } from '@weasel-js/routing/react';
import {
  type DefaultTextData,
  textEditJoin,
  type UseSceneTextEditReturn,
  useSceneTextEdit,
} from '@weasel-js/text-tools';
import { MARK_COLOR, MARK_TEXT_SIZE } from '../export/paint';
import type { WorldRect } from '../markModel/frac';
import type { MarkScene } from '../markModel/markScenes';
import type { AnnotationData } from '../types';

/** A mark as the text editor reads it: none of text-tools' default fields is ever written to it. */
type MarkTextData = AnnotationData & DefaultTextData;

/** What the pane's editor reads that the mark does not carry itself. */
export interface MarkTextEditOptions {
  /** The pane's camera, in the edit host's pixels, read at each projection. Null before the pane is placed. */
  view: () => View | null;
  /** The color the pane draws `data` in: its status's, else its own, else the default. */
  colorOf: (data: AnnotationData) => string | undefined;
}

const IDENTITY: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

/**
 * The pane's text editor over `scene`, mounting its overlay in `host`: a box laid exactly over the pane's input box,
 * beside it rather than inside it, so a press or a key in the overlay never reaches the pane's gesture dispatcher.
 */
export function useMarkTextEdit(
  scene: MarkScene,
  host: HTMLElement | null,
  options: MarkTextEditOptions,
): UseSceneTextEditReturn {
  const opts = useLatest(options);
  return useSceneTextEdit(scene as unknown as Scene<MarkTextData, 'marks', WorldRect>, host, {
    isText: (d) => d.kind === 'text',
    // One plain string: no styling from a shortcut, a control, or a paste, and never a run in the mark's data.
    isPlain: () => true,
    getText: (d) => d.title ?? '',
    setText: (d, text) => ({ ...d, title: text }),
    getRuns: () => undefined,
    setRuns: (d) => d,
    setStyle: (d) => d,
    getStyle: (d) => ({ fontSize: d.fontSize ?? MARK_TEXT_SIZE }),
    getPaint: (d) => ({ fill: { paint: { color: opts.current.colorOf(d) ?? MARK_COLOR } } }),
    view: () => opts.current.view() ?? IDENTITY,
  });
}

/** Publishes the pane's editor as the `textEdit` dep. A child of `<SceneCanvas>`, so it registers over the stub the
 *  text preset leaves in a canvas that paints into another's buffer. */
export function MarkTextEditDep({ edit }: { edit: UseSceneTextEditReturn }): null {
  const editRef = useLatest(edit);
  useDepSource('textEdit', () => ({
    startEdit: (id, o) => editRef.current.startEdit(id, o),
    textAt: (at) => editRef.current.textAt(at),
    isTextNode: (id) => editRef.current.isTextNode(id),
  }));
  return null;
}

/** A text mark's commands less its glyphs, while the editor's overlay stands in for them. Its box, stale or untitled,
 *  goes on painting. */
export function withoutGlyphs(commands: DrawCommand[]): DrawCommand[] {
  return commands.filter((c) => c.kind !== 'text');
}

/**
 * A new text mark as the insert makes it. One with no words is made to be typed into: its commit opens the run its
 * first edit joins, so one undo takes the mark and its words together, and drops into its caret. One arriving with
 * words, as a paste does, is its own entry and opens nothing.
 */
export function typedMark(data: AnnotationData, pose?: WorldRect): InsertedNode {
  const node: InsertedNode = pose ? { data, pose } : { data };
  if (data.kind !== 'text' || data.title) return node;
  return {
    ...node,
    batch: textEditJoin,
    inserted: (id, deps) => deps.get('textEdit')?.startEdit(id, { caret: 0 }),
  };
}
