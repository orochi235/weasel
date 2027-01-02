/**
 * Writing a sequence edit into a scene: the root's data replaced and its parts
 * drawn again, as one undo entry.
 */
import { addOnPages, insertLayerOf, worldPoses, type InvocationCtx, type RectPose, type AnyScene } from '@weasel-js/core';
import type { MeasureRowText } from '../body';
import { diagramThemeOf, themeFont } from '../theme/resolve';
import type { DiagramTheme } from '../theme/types';
import { setSequenceText } from './edit';
import { sequenceLocked } from './layer';
import { sequenceLayout, type SequenceLayout } from './layout';
import { rebuildParts } from './rebuild';
import { sequenceSpecs } from './specs';
import { sequenceRootOf } from './trait';
import { ownedSequencePart } from './parts';
import type { SequenceData } from './types';

/** How a scene's sequences are drawn when an edit builds their parts again. */
export interface SequenceDrawOptions {
  /** Measures text. Default an estimate from character count; pass what the sequence was first drawn with. */
  measure?: MeasureRowText;
  /** Default the scene's own `diagram:theme`. */
  theme?: DiagramTheme;
}

/** The world pose `id` stands at. */
const worldPose = (scene: AnyScene, id: string): RectPose =>
  worldPoses(scene, 'document')(id as never) as RectPose;

/**
 * The face root `id`'s parts are laid out in: the font the root holds as its own, else `theme`'s, else the scene's
 * own theme's. `own` says the root holds it, which a rebuild keeps on the root. Everything that lays a root out
 * (an edit's rebuild, a drag's preview) asks here, so a preview stands where its commit lands.
 */
export function sequenceFaceOf(
  scene: AnyScene, id: string, theme?: DiagramTheme,
): { font: { fontFamily: string; fontSize: number }; own: boolean } {
  const node = scene.get(id as never);
  const held = node === undefined ? undefined : sequenceRootOf(node)?.font;
  return held !== undefined ? { font: held, own: true } : { font: themeFont(theme ?? diagramThemeOf(scene)), own: false };
}

/** Where every part of `data` would stand as root `id`'s, in its frame, laid out as {@link commitSequence} would draw it with `opts`. */
export function proposedLayout(scene: AnyScene, id: string, data: SequenceData, opts: SequenceDrawOptions): SequenceLayout {
  const { font } = sequenceFaceOf(scene, id, opts.theme);
  return sequenceLayout(data, { font, ...(opts.measure ? { measure: opts.measure } : {}) });
}

/** Draws root `id` again from `data`, in the caller's batch. */
function rebuild(scene: AnyScene, id: string, data: SequenceData, opts: SequenceDrawOptions): void {
  const theme = opts.theme ?? diagramThemeOf(scene);
  const face = sequenceFaceOf(scene, id, theme);
  rebuildParts(scene, id, sequenceSpecs(data, {
    id, at: worldPose(scene, id), theme, layer: scene.get(id as never)!.layer, composition: scene.composition as never,
    ...(opts.measure ? { measure: opts.measure } : {}),
    // A font of the theme's goes in unnamed, so the root holds none and the next theme moves it.
    ...(face.own ? { font: face.font } : {}),
  }) as never);
}

/**
 * Replaces root `id`'s sequence with `data` and builds its parts again, as one undo entry under `label`.
 * Each part that stays keeps its node, with what hides it and what depends on it. A sequence whose root or any part is
 * locked is left as it stands, as {@link redrawSequences} leaves it, and so is one where a part that goes would take a
 * locked node depending on it.
 */
export function commitSequence(scene: AnyScene, id: string, data: SequenceData, label: string, opts: SequenceDrawOptions = {}): void {
  const node = scene.get(id as never);
  if (node === undefined || sequenceRootOf(node) === null || sequenceLocked(scene, id)) return;
  scene.batch(label, () => rebuild(scene, id, data, opts));
}

/**
 * Adds a new sequence root drawing `data` with its top-left corner at `at`,
 * as one undo entry under `label`, and returns its id. In a paged scene it goes
 * on the page holding it, where it stands (`addOnPages`). On `layer`, default
 * the one a top-level insert goes on (`insertLayerOf`).
 */
export function startSequence(
  scene: AnyScene, at: { x: number; y: number }, data: SequenceData, label: string, opts: SequenceDrawOptions & { layer?: string } = {},
): string {
  const id = scene.mintId() as string;
  const layer = opts.layer ?? insertLayerOf(scene) ?? 'main';
  const specs = sequenceSpecs(data, {
    id, at, theme: opts.theme ?? diagramThemeOf(scene), layer, composition: scene.composition as never,
    ...(opts.measure ? { measure: opts.measure } : {}),
  });
  scene.batch(label, () => { addOnPages(scene, specs as never); });
  return id;
}

/** Builds every sequence in `scene` again from its own data, in the batch the caller has open: after a theme
 *  change. A sequence {@link commitSequence} would leave as it stands is left here too. */
export function redrawSequences(scene: AnyScene, opts: SequenceDrawOptions = {}): void {
  for (const node of scene.renderOrderNodes()) {
    const root = sequenceRootOf(node);
    if (root === null || sequenceLocked(scene, node.id)) continue;
    rebuild(scene, node.id, root.sequence, opts);
  }
}

/** A sequence edit: root `id`'s new data. */
export interface SequenceEdit {
  id: string;
  data: SequenceData;
  /** What undo calls it. */
  label: string;
}

/**
 * Folds a text edit that has just been written to one of a sequence's text
 * parts into its root's data: the edit is undone and `commit` gets the
 * sequence with the new text, so the change is one entry on the data, not a
 * part that the next build would overwrite. `wrote` is what the editor's
 * `onEnd` answers: whether the edit changed the scene. Does nothing when it did
 * not, or for any other node. Text that changes nothing in the data (an
 * emptied head label, which falls back to the participant's id) or an edit
 * to a locked sequence is undone without a commit, so the part shows what the sequence draws again. Either way
 * the undone edit leaves nothing to redo.
 */
export function foldSequenceText(scene: AnyScene, textId: string, wrote: boolean, commit: (edit: SequenceEdit) => void): void {
  if (!wrote) return;
  const node = scene.get(textId as never);
  const part = node === undefined ? null : ownedSequencePart(scene, node);
  const root = part === null ? undefined : scene.get(part.root as never);
  const held = root === undefined ? null : sequenceRootOf(root);
  if (part === null || held === null || part.target === undefined) return;
  const text = (node!.data as { text?: unknown }).text;
  if (typeof text !== 'string') return;
  const next = sequenceLocked(scene, part.root) ? held.sequence : setSequenceText(held.sequence, part.target, text);
  scene.undo();
  scene.history.dropRedo();
  if (next !== held.sequence) commit({ id: part.root, data: next, label: 'Edit text' });
}

/** Options for a sequence's editing actions: how an edit is committed and drawn. */
export interface SequenceEditOptions extends SequenceDrawOptions {
  /** Defaults to {@link commitSequence} against `deps.scene`, with the draw options. */
  commit?: (edit: SequenceEdit, ctx: Pick<InvocationCtx, 'deps'>) => void;
  id?: string;
}

/**
 * `opts.commit`, or {@link commitSequence} against the scene the edit's deps hold, drawn with `opts`. An edit to a
 * root the deps' scene holds locked, by the root or any part, is dropped before either sees it: a lock on any part
 * holds the whole sequence, whoever commits the edit.
 */
export function sequenceCommitOf(opts: SequenceEditOptions): (edit: SequenceEdit, ctx: Pick<InvocationCtx, 'deps'>) => void {
  const commit = opts.commit;
  return (edit, ctx) => {
    const scene = ctx.deps.scene as AnyScene | undefined;
    if (scene !== undefined && scene.get(edit.id as never) !== undefined && sequenceLocked(scene, edit.id)) return;
    if (commit !== undefined) commit(edit, ctx);
    else if (scene !== undefined) commitSequence(scene, edit.id, edit.data, edit.label, opts);
  };
}
