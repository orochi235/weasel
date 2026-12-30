import { type FeaturePreset, type PlacedPage, type RenderLayer, type RectPose, type SceneCanvasSnap, type SceneNode } from '@weasel-js/core';
import { diagramEdgeOf, diagramLabelOf } from '@weasel-js/diagram';
import { createSpacingHintsPreset } from '@weasel-js/guides';
import * as textTools from '@weasel-js/text-tools/presets';
import { usePageGrid, type PageSize } from '@weasel-js/editor';
import { useMemo } from 'react';
import { useChartPref } from './prefs';
import * as presets from '@weasel-js/editing/presets';

/** A heavier line every inch at the default 12 per line. */
const ACCENT_EVERY = 8;

/** Connectors and their labels are top-level siblings of the bodies; only bodies are lined up with. */
const isBody = (node: SceneNode<unknown, string, unknown>): boolean =>
  diagramEdgeOf(node) === null && diagramLabelOf(node) === null;

export interface ChartSnap {
  gridLayer: RenderLayer<unknown> | undefined;
  snap: SceneCanvasSnap<RectPose>;
  features: readonly FeaturePreset[];
}

/** Chart mode's grid over `page` and snapping, each shape's to the grid of the one of `pages` it is on, from the View
 *  preferences, with line colors read against `background`. Each value keeps its identity until its inputs change. */
export function useChartSnap(
  page: PageSize & { x: number; y: number }, pages: readonly PlacedPage[], background: string,
): ChartSnap {
  const [visible] = useChartPref('view.gridVisible');
  const [spacing] = useChartPref('view.gridSpacing');
  const [snapToGrid] = useChartPref('view.snapToGrid');
  const [align] = useChartPref('view.alignmentSnap');
  const [spacingSnap] = useChartPref('view.spacingSnap');

  const grid = usePageGrid({
    page, pages, spacing, background, accentEvery: ACCENT_EVERY, visible, snap: snapToGrid,
  });
  const source = grid.source;
  const snap = useMemo<SceneCanvasSnap<RectPose>>(() => ({ sources: source ? [source] : [] }), [source]);

  const features = useMemo<readonly FeaturePreset[]>(() => {
    if (!align && !spacingSnap) return [presets.draw, textTools.textTools];
    return [presets.draw, textTools.textTools, createSpacingHintsPreset({ spacing: spacingSnap, align, filter: isBody, ...(spacingSnap ? {} : { readout: false }) })];
  }, [align, spacingSnap]);

  return { gridLayer: grid.layer, snap, features };
}
