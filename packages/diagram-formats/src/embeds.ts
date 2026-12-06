/** Plots and sequences drawn among a graph page's shapes, to and from a scene. */
import { RIGID_POSE_COMPOSITION, worldPosesOf, type PlacedPage, type RectPose } from '@weasel-js/core';
import type { Vec2 } from '@weasel-js/core/math';
import { diagramContainerOf, sequenceRootOf, sequenceSpecs, type DiagramSpec, type DiagramTheme, type MeasureRowText } from '@weasel-js/diagram';
import { plotRootOf, plotSpecs } from '@weasel-js/plot';
import type { GraphPage, PageEmbed } from './document';
import { plotMeasureOf, plotThemeOf } from './plotPages';

type Draw = { theme: DiagramTheme; measure?: MeasureRowText };

/** A scene node as {@link embedOf} reads it: at the pose it draws at in document space. */
interface EmbedNode { id: string; pose: RectPose; data: unknown }

/** The id of the group a page-level embed is drawn in, which keeps its page a graph page. */
export const embedGroupIdOf = (embedId: string): string => `${embedId}/group`;

/**
 * Plot or sequence root `node` as an embed of the page placed at `page`, its box from the page's corner, and the
 * container or lane it is in when its parent, `parent`, is one. `null` for a node that is neither root.
 */
export function embedOf(node: EmbedNode, parent: { id: string; data: unknown } | undefined, page: Vec2): PageEmbed | null {
  const { x, y, width, height } = node.pose;
  const box = { x: x - page.x, y: y - page.y, width, height };
  const role = parent === undefined ? undefined : diagramContainerOf(parent as never)?.role;
  const container = role === 'container' || role === 'lane' ? { container: parent!.id } : {};
  const plot = plotRootOf(node);
  if (plot !== null) return { kind: 'plot', id: node.id, box, ...container, data: plot.data };
  const sequence = sequenceRootOf(node as never);
  return sequence === null ? null : { kind: 'sequence', id: node.id, box, ...container, data: sequence.sequence };
}

/**
 * The specs of every embed on the graph pages, each placed with its page, after `graphSpecs`, which drew them and
 * which must hold every container an embed names. One in a container goes in it; any other goes in a group of its
 * own (`embedGroupIdOf`), as a plot or sequence must sit below the top of its page for the page to stay a graph page.
 */
export function embedSpecs(
  pages: readonly { page: GraphPage; at: PlacedPage }[], graphSpecs: readonly DiagramSpec[], draw: Draw,
): DiagramSpec[] {
  if (!pages.some(({ page }) => (page.embeds ?? []).length > 0)) return [];
  const world = worldPosesOf(graphSpecs as never, RIGID_POSE_COMPOSITION) as Map<string, RectPose>;
  const out: DiagramSpec[] = [];
  for (const { page, at } of pages) {
    for (const embed of page.embeds ?? []) {
      const box = { ...embed.box, x: embed.box.x + at.x, y: embed.box.y + at.y };
      const holder = embed.container !== undefined ? world.get(embed.container) : undefined;
      let parent: string;
      let local: RectPose;
      if (holder !== undefined) {
        parent = embed.container!;
        local = { ...box, x: box.x - holder.x, y: box.y - holder.y };
      } else {
        parent = embedGroupIdOf(embed.id);
        out.push({ kind: 'group', id: parent, layer: 'main', pose: box, data: {} } as never);
        local = { ...box, x: 0, y: 0 };
      }
      const specs = embed.kind === 'plot'
        ? plotSpecs(embed.data, {
          id: embed.id, box: local, theme: plotThemeOf(draw.theme), ...(draw.measure ? { measure: plotMeasureOf(draw.measure) } : {}),
        }) as unknown as DiagramSpec[]
        : sequenceSpecs(embed.data, { id: embed.id, at: { x: local.x, y: local.y }, theme: draw.theme, ...(draw.measure ? { measure: draw.measure } : {}) });
      out.push(...specs.map((s) => (s.id === embed.id ? { ...s, parent: parent as never } : s)));
    }
  }
  return out;
}
