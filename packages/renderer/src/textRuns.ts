import { resolveRuns, evictRunsForRefill, type ResolvedRun, type ResolvedTextStyle, type StyledRun } from '@weasel-js/text';
import { outlineGeneration } from './cache/outlineGeneration';

interface AuthoredRuns {
  runs: StyledRun[];
  style: ResolvedTextStyle;
  scale: number;
  generation: string;
}

/** What each resolved run list was made from, for lists whose text or sizes came from their faces. */
const authoredOf = new WeakMap<readonly ResolvedRun[], AuthoredRuns>();

/** Whether resolving `run` asks its face for small capitals or a script's size and shift. */
const readsFace = (run: StyledRun, style: ResolvedTextStyle): boolean =>
  (run.script ?? style.script) !== undefined || (run.fontVariantCaps ?? style.fontVariantCaps) === 'small-caps';

/** Note what `resolved` was made from, `generation` being {@link outlineGeneration} before it was. */
export function rememberAuthoredRuns(
  resolved: readonly ResolvedRun[], runs: readonly StyledRun[], style: ResolvedTextStyle, scale: number, generation: string,
): void {
  if (runs.some((r) => readsFace(r, style))) {
    // Copies: the style is a scratch, and a caller may rewrite its runs in place.
    authoredOf.set(resolved, { runs: runs.map((r) => ({ ...r })), style: { ...style }, scale, generation });
  } else {
    authoredOf.delete(resolved);
  }
}

/**
 * Bring what `runs` read from their faces up to the faces registered now: a list resolved while its face loaded holds
 * synthesized small capitals and default script sizes. Paints are left alone, which `refreshTextPaints` keeps.
 */
export function refreshRuns(runs: readonly ResolvedRun[]): void {
  const authored = authoredOf.get(runs);
  if (authored === undefined) return;
  const generation = outlineGeneration();
  if (authored.generation === generation) return;
  authored.generation = generation;
  const fresh = resolveRuns(authored.runs, authored.style, authored.scale);
  evictRunsForRefill(runs);
  runs.forEach((run, i) => takeFaceFields(run, fresh[i]));
}

function takeFaceFields(run: ResolvedRun, from: ResolvedRun): void {
  run.text = from.text;
  run.fontSize = from.fontSize;
  run.baselineShift = from.baselineShift;
  if (from.srcMap) run.srcMap = from.srcMap; else delete run.srcMap;
  if (from.sizeMap) run.sizeMap = from.sizeMap; else delete run.sizeMap;
  if (from.fontFeatures) run.fontFeatures = from.fontFeatures; else delete run.fontFeatures;
  if (from.strutSize !== undefined) run.strutSize = from.strutSize; else delete run.strutSize;
}
