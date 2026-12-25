/**
 * Editing a chart's text in place, through a canvas's own text editor: a text
 * mark whose datum names an `edit` is the spec's text, and closing the editor
 * folds what was typed into one edit of the spec.
 */
import { useLatest, type NodeId, type AnyScene } from '@weasel-js/core';
import { isTextData } from '@weasel-js/text';
import { type CanvasTextEditorOptions } from '@weasel-js/text-tools';
import { useMemo } from 'react';
import type { PlotDatum } from '../marks/types';
import type { PlotMeasure } from '../measure';
import { compilePlot } from '../plotData';
import { plotMarkKeyOf, plotMarkOf, plotMeasureOf, plotRootOf, plotSizeOf } from '../plotScene';
import type { PlotEdit } from './dragAction';
import { plotEditorOf } from './editors';

/** The datum of a text mark an edit can set: one naming what it edits under `edit`, or `null` for any other node. */
export function plotTextDatumOf(node: { data: unknown } | undefined): PlotDatum | null {
  const mark = plotMarkOf(node);
  return mark?.kind === 'text' && typeof mark.datum?.edit === 'string' ? mark.datum : null;
}

/** The text the spec gives the mark, as compiled with `measure` (else the root's own): what it showed before an edit. */
function compiledText(scene: AnyScene, rootId: string, node: NonNullable<ReturnType<AnyScene['get']>>, measure: PlotMeasure | undefined): string | undefined {
  const root = scene.get(rootId as NodeId)!;
  const trait = plotRootOf(root)!;
  const key = plotMarkKeyOf(node);
  return compilePlot(trait.data, plotSizeOf(root), trait.theme, plotMeasureOf(trait, measure)).find((m) => m.key === key)?.data.text;
}

/** Whether `data` is a chart's text an edit can set. */
export const isPlotText = (data: unknown): boolean => isTextData(data) && plotTextDatumOf({ data }) !== null;

/**
 * Folds a text edit just written to one of a chart's text marks into its
 * root's spec: the edit is undone and `commit` gets the spec with the new
 * text, so the change is one entry on the spec, not a mark the next compile
 * would overwrite. Does nothing for any other node, or text left as the chart
 * showed it. Text that changes nothing in the spec, or does not read (a value
 * that is not a number), is undone with nothing left to redo, so the mark
 * shows the spec again. `measure` is the one the chart was compiled with,
 * by default the one its root keeps ({@link plotMeasureOf}).
 */
export function foldPlotText(
  scene: AnyScene, textId: string, commit: (edit: PlotEdit & { label: string }) => void, measure?: PlotMeasure,
): void {
  const node = scene.get(textId as NodeId);
  const datum = plotTextDatumOf(node);
  const rootId = datum === null ? null : node!.parent;
  const trait = rootId === null ? null : plotRootOf(scene.get(rootId));
  const editor = trait === null ? null : plotEditorOf(trait.data);
  const text = (node?.data as { text?: unknown } | undefined)?.text;
  if (datum === null || trait === null || editor?.text === undefined || typeof text !== 'string') return;
  // Text left as the chart showed it wrote no entry, so there is nothing to undo and no edit to fold.
  if (text === compiledText(scene, rootId as string, node!, measure)) return;
  const next = editor.text(trait.data, datum, text);
  scene.undo();
  scene.history.dropRedo();
  if (next === trait.data) return;
  commit({ rootId: rootId as string, data: next, label: 'Edit text' });
}

/**
 * The `<SceneCanvas textEditor>` options that open on a chart's text and, as
 * the edit closes, fold it into one edit of the spec for `commit`. `measure`
 * is the one the chart was compiled with, by default the one its root keeps.
 */
export function usePlotTextEdit(
  scene: AnyScene, commit: (edit: PlotEdit & { label: string }) => void, measure?: PlotMeasure,
): Exclude<CanvasTextEditorOptions<unknown>, false> {
  const latest = useLatest(commit);
  const latestMeasure = useLatest(measure);
  return useMemo(() => ({
    isText: isPlotText,
    isPlain: isPlotText,
    onEnd: (id: string) => foldPlotText(scene, id, (edit) => latest.current(edit), latestMeasure.current),
  }), [scene, latest, latestMeasure]);
}
