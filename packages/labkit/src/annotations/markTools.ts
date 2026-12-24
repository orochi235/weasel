import {
  type FeaturePreset,
  type InsertNodeFactories,
  type InsertNodeFactory,
  useLatest,
} from '@weasel-js/core';
import { KIT_TOOL_IDS, type KitToolId } from '@weasel-js/editing';
import * as presets from '@weasel-js/editing/presets';
import { usePencilTool } from '@weasel-js/path-tools';
import { setOwn } from '@weasel-js/registry';
import type { ToolOptionValues } from '@weasel-js/routing';
import { createTextTool } from '@weasel-js/text-tools';
import * as textTools from '@weasel-js/text-tools/presets';
import { useMemo } from 'react';
import { boundsOf, toShape, type WorldRect } from './frac';
import { markStyleFrom } from './options';
import { pastedMarksReviver } from './pasteMarks';
import { seenPosition } from './staleness';
import { ANNOTATION_WEASEL_TOOLS, annotationToolInfo, annotationToolOptions } from './toolMap';
import type { AnnotationData, AnnotationKind, AnnotationTarget, FracPoint } from './types';
import { useLabToolOptionValues } from './useLabToolOptions';

/** Every vertex the insert carried, in world units. */
function verticesOf(extras: Record<string, unknown>): readonly FracPoint[] | undefined {
  if (extras.kind === 'line') return [extras.a as FracPoint, extras.b as FracPoint];
  if (extras.kind === 'pencil') {
    const samples = extras.samples as FracPoint[];
    return samples.length > 0 ? samples : undefined;
  }
  return undefined;
}

/** The pose and shape an insert's vertices make: the box that holds them, and
 *  the vertices stored against that very box. Undefined for an insert that
 *  carries no vertices, whose drag bounds are the whole geometry. */
export function insertedGeometry(
  extras: Record<string, unknown>,
): { pose: WorldRect; shape: readonly FracPoint[] } | undefined {
  const vertices = verticesOf(extras);
  if (!vertices) return undefined;
  const box = boundsOf(vertices);
  if (!box) return undefined;
  return {
    pose: box,
    shape: toShape(vertices, box),
  };
}

/** The text tool, from text-tools; the pencil is mounted from path-tools, and editing's shape tools by id. */
const ANNOTATION_TEXT: FeaturePreset = {
  id: 'annotations:text',
  tools: [createTextTool()],
  includes: [textTools.text],
};
/** What a pane's canvas edits with: `presets.edit` without `group`, since the mark model has no group kind and a
 *  group is a node nothing paints or exports. */
export const MARK_FEATURES: readonly FeaturePreset[] = [
  presets.pick,
  presets.move,
  presets.transform,
  presets.escape,
  presets.contextMenu,
  presets.selectAll,
  presets.duplicate,
  presets.delete,
  presets.nudge,
  presets.style,
  presets.clipboard,
  presets.shapeToolsOffered,
  ANNOTATION_TEXT,
];
const BUILTIN_ANNOTATION_TOOLS = ANNOTATION_WEASEL_TOOLS.filter(
  (t): t is Extract<typeof t, KitToolId> => (KIT_TOOL_IDS as readonly string[]).includes(t),
);

/** One factory per weasel tool, each making the mark the rail's tool means. */
function insertFactories(
  target: AnnotationTarget,
  toolRef: { readonly current: string | null },
  configRef: { readonly current: unknown },
  values: ToolOptionValues,
): InsertNodeFactories {
  const id = target.id;
  const buildMark: InsertNodeFactory = (_bounds, extras) => {
    const info = annotationToolInfo(toolRef.current);
    const kind: AnnotationKind | undefined = info?.kind;
    if (!kind) return null;
    const seen = seenPosition(target, configRef.current);
    const tool = toolRef.current ?? '';
    const style = markStyleFrom(tool, annotationToolOptions(tool), values);
    const geometry = insertedGeometry(extras as unknown as Record<string, unknown>);
    if (!geometry)
      return { data: { target: id, kind, ...style, ...seen } satisfies AnnotationData };
    const data: AnnotationData = { target: id, kind, shape: geometry.shape, ...style, ...seen };
    return { data, pose: geometry.pose };
  };
  const factories: InsertNodeFactories = {};
  for (const kind of ANNOTATION_WEASEL_TOOLS) {
    if (kind === 'select') continue;
    const factory: NonNullable<InsertNodeFactories[typeof kind]> = buildMark;
    setOwn(factories, kind, factory);
  }
  return factories;
}

/** What the pane's canvas mounts to make marks: the features, the weasel tools the rail's tools drive, and an
 *  insert factory for each that reads the tool the pane holds now. */
export function useMarkTools(
  target: AnnotationTarget,
  activeToolId: string | null,
  config: unknown,
) {
  // Read in the insert factory, which is built once and must see the tool the
  // pane is holding now — `arrow` and `stroke` are indistinguishable from
  // `line` and `pencil` at the weasel end.
  const toolRef = useLatest(activeToolId);
  const configRef = useLatest(config);
  const optionValues = useLabToolOptionValues();
  const pencil = usePencilTool();
  const ingestion = useMemo(
    () => ({ clipboard: { reviver: pastedMarksReviver(target.id) } }),
    [target.id],
  );
  return {
    features: MARK_FEATURES,
    ingestion,
    defaultTools: BUILTIN_ANNOTATION_TOOLS,
    tools: { pencil },
    insertNodeFactories: insertFactories(target, toolRef, configRef, optionValues),
  };
}
