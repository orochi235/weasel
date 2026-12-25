/**
 * Writing a sequence edit into a scene: the root's data replaced and its parts
 * built again, as one undo entry.
 */
import { addOnPages, insertLayerOf, worldPoses, type InvocationCtx, type RectPose, type AnyScene } from '@weasel-js/core';
import type { MeasureRowText } from '../body';
import { diagramThemeOf, themeFont } from '../theme/resolve';
import type { DiagramTheme } from '../theme/types';
import { mapSteps, sequenceTextOf, setSequenceText, stepListOf } from './edit';
import { sequenceLocked } from './layer';
import { sequenceSpecs } from './specs';
import { sequencePartOf, sequenceRootOf, type SeqPartTrait } from './trait';
import type { SeqStep, SequenceData } from './types';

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

type ActivationOpener = SeqStep | string;

function activationOpeners(data: SequenceData) {
  const seen = new Set<SeqStep>();
  const repeated = new Set<SeqStep>();
  mapSteps(data.steps, (step) => {
    if (seen.has(step)) repeated.add(step);
    seen.add(step);
    return step;
  });
  return (part: SeqPartTrait): ActivationOpener | undefined => {
    const opener = part.marks?.[0];
    if (opener === undefined) return undefined;
    if ('message' in opener) return JSON.stringify([opener.message, opener.flag]);
    const step = stepListOf(data.steps, opener.place.parent)?.[opener.place.index];
    return step !== undefined && !repeated.has(step) ? step : undefined;
  };
}

/** Rebuilds the parts in the caller's batch. Selection follows the activation's opener or
 * drops the bar when its opener cannot be identified uniquely. */
function rebuild(scene: AnyScene, id: string, data: SequenceData, opts: SequenceDrawOptions): void {
  const root = scene.get(id as never)!;
  const at = worldPose(scene, id);
  const held = sequenceRootOf(root)!;
  const theme = opts.theme ?? diagramThemeOf(scene);
  const face = sequenceFaceOf(scene, id, theme);
  const [own, ...parts] = sequenceSpecs(data, {
    id, at, theme, layer: root.layer, composition: scene.composition as never,
    ...(opts.measure ? { measure: opts.measure } : {}),
    // A font of the theme's goes in unnamed, so the root holds none and the next theme moves it.
    ...(face.own ? { font: face.font } : {}),
  });
  const selected = scene.getSelection();
  const selectedBars = new Map<string, SeqPartTrait>();
  const after = new Map<ActivationOpener, string | undefined>();
  for (const selectedId of selected) {
    const node = scene.get(selectedId);
    const part = node === undefined ? null : sequencePartOf(node);
    if (part?.root === id && part.part === 'activation') selectedBars.set(selectedId, part);
  }
  const before = new Map<string, ActivationOpener | undefined>();
  if (selectedBars.size > 0) {
    const readOldOpener = activationOpeners(held.sequence);
    for (const [selectedId, part] of selectedBars) before.set(selectedId, readOldOpener(part));
    const readOpener = activationOpeners(data);
    for (const node of parts) {
      const part = sequencePartOf(node);
      if (part?.part !== 'activation') continue;
      const opener = readOpener(part);
      if (opener !== undefined) after.set(opener, after.has(opener) ? undefined : node.id);
    }
  }
  scene.removeMany([...scene.childrenOf(id as never)]);
  const pose = root.pose as RectPose;
  scene.update(id as never, { data: own!.data });
  scene.setPose(id as never, { ...pose, width: own!.pose.width, height: own!.pose.height } as never);
  for (const part of parts) scene.add(part as never);
  const kept = selected.flatMap((selectedId) => {
    if (!before.has(selectedId)) return scene.get(selectedId) === undefined ? [] : [selectedId];
    const opener = before.get(selectedId);
    const nextId = opener === undefined ? undefined : after.get(opener);
    return nextId === undefined ? [] : [nextId as typeof selectedId];
  });
  const current = scene.getSelection();
  if (kept.length !== current.length || kept.some((keptId, i) => keptId !== current[i])) scene.setSelection(kept);
}

/**
 * Replaces root `id`'s sequence with `data` and builds its parts again, as one undo entry under `label`.
 * A sequence whose root or any part is locked is left as it stands, as {@link redrawSequences} leaves it.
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
 *  change. A sequence whose root or any part is locked is left as it is. */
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
 * part that the next build would overwrite. Does nothing for any other node,
 * or text that did not change. Text that changes nothing in the data (an
 * emptied head label, which falls back to the participant's id) is undone
 * without a commit, so the part shows what the sequence draws again.
 */
export function foldSequenceText(scene: AnyScene, textId: string, commit: (edit: SequenceEdit) => void): void {
  const node = scene.get(textId as never);
  const part = node === undefined ? null : sequencePartOf(node);
  const root = part === null ? undefined : scene.get(part.root as never);
  const held = root === undefined ? null : sequenceRootOf(root);
  if (part === null || held === null || part.target === undefined) return;
  const text = (node!.data as { text?: unknown }).text;
  if (typeof text !== 'string') return;
  const next = setSequenceText(held.sequence, part.target, text);
  if (next === held.sequence) {
    if (text !== sequenceTextOf(held.sequence, part.target)) scene.undo();
    return;
  }
  scene.undo();
  commit({ id: part.root, data: next, label: 'Edit text' });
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
