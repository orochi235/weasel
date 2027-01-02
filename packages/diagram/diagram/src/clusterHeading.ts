import type { AnyScene } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import type { MeasureRowText } from './body';
import { rowStyle, type TextData } from './bodyRelayout';
import { diagramAnchorOf, diagramClusterOf } from './clusterBox';
import { clusterLabelIdOf, headingRoom, stackHeading } from './dataClusters';
import type { DiagramSceneData } from './dataTypes';
import { filledMeasure, measureRowText } from './rowMeasure';

type SceneNode = NonNullable<ReturnType<AnyScene['get']>>;

/** The cluster headings in the scene, keyed by the box they title. */
export function clusterHeadings(scene: AnyScene): Map<string, SceneNode[]> {
  const headings = new Map<string, SceneNode[]>();
  for (const node of scene.renderOrderNodes()) {
    if (!Array.isArray(node.dependsOn) || node.dependsOn.length !== 1) continue;
    const [id] = node.dependsOn;
    if (node.id !== clusterLabelIdOf(id!) && !node.id.startsWith(`${id}/row:`)) continue;
    const cluster = scene.get(id as never);
    if (cluster === undefined || diagramClusterOf(cluster) === null || diagramAnchorOf(node)?.offset === undefined) continue;
    const lines = headings.get(id!);
    if (lines === undefined) headings.set(id!, [node]);
    else lines.push(node);
  }
  return headings;
}

export function headingLocked(scene: AnyScene, id: string, lines: readonly SceneNode[]): boolean {
  return scene.isLocked(id as never) || lines.some((line) => scene.isLocked(line.id));
}

/** Remeasure the lines, and move the box's heading inset with them. */
export function reflowHeadings(
  scene: AnyScene, headings: ReadonlyMap<string, readonly SceneNode[]>, ids: Iterable<string>, measure?: MeasureRowText,
): void {
  const sizeOf = filledMeasure({ fontFamily: 'sans-serif', fontSize: 12 }, measure);
  for (const id of ids) {
    const lines = headings.get(id)!;
    if (headingLocked(scene, id, lines)) continue;
    const owner = scene.get(id as never)!;
    const cluster = diagramClusterOf(owner)!;
    const ordered = lines.map((line) => ({ line, y: diagramAnchorOf(line)!.offset!.y }))
      .sort((a, b) => a.y - b.y);
    const [first, second] = ordered;
    const gap = second === undefined ? 0 : second.y - first!.y - (first!.line.pose as Rect).height;
    const pad = typeof cluster.inset === 'number' ? cluster.inset : cluster.inset?.left ?? 12;
    const stacked = stackHeading(ordered.map(({ line }) => {
      const current = scene.get(line.id)!;
      const data = current.data as DiagramSceneData;
      return { current, data, ...measureRowText(data.text ?? '', rowStyle(data.style as TextData['style']), sizeOf) };
    }), gap);
    for (const { current, data, y, width, height } of stacked) {
      const anchor = diagramAnchorOf(current)!;
      const at = current.pose as Rect;
      scene.setPose(current.id, { ...at, width, height } as never);
      scene.update(current.id, { data: { ...data, diagram: { ...data.diagram, anchor: { ...anchor, offset: { ...anchor.offset!, y: pad + y } } } } });
    }
    const data = owner.data as DiagramSceneData;
    const room = headingRoom(stacked, pad);
    const inset = { ...room.inset, ...(typeof cluster.inset === 'object' ? cluster.inset : {}), top: room.inset.top };
    scene.update(owner.id, { data: { ...data, diagram: { ...data.diagram, cluster: { ...cluster, ...room, inset } } } });
  }
}
