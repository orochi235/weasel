/** Plots and sequences drawn among a graph page's shapes, to and from a scene. */
import { RIGID_POSE_COMPOSITION, worldPosesOf, type PlacedPage, type RectPose } from '@weasel-js/core';
import type { Vec2 } from '@weasel-js/core/math';
import { diagramContainerOf, sequenceRootOf, sequenceSpecs, type DiagramSpec, type DiagramTheme, type MeasureRowText } from '@weasel-js/diagram';
import { plotRootOf, plotSpecs } from '@weasel-js/plot';
import { freshId } from '@weasel-js/registry';
import { poseLinearOf, type PoseLinear } from '@weasel-js/geom';
import type { EmbedBase, GraphPage, PageEmbed } from './document';
import { plotMeasureOf, plotThemeOf } from './plotPages';

type Draw = { theme: DiagramTheme; measure?: MeasureRowText };

/** A scene node as {@link embedOf} reads it: at the pose it draws at in document space. */
interface EmbedNode { id: string; pose: RectPose; data: unknown }

/** The id the group a page-level embed is drawn in is minted from: free of every other id, it is this, else this
 *  numbered. The group is scaffolding the document never writes (`kindOf` answers `null` for it), so its id may change. */
const embedGroupBase = (embedId: string): string => `${embedId}/group`;

/**
 * Plot or sequence root `node` as an embed of the page placed at `page`, its box from the page's corner, and the
 * container or lane it is in when its parent, `parent`, is one. `null` for a node that is neither root.
 */
export function embedOf(node: EmbedNode, parent: { id: string; data: unknown } | undefined, page: Vec2): PageEmbed | null {
  const { x, y, width, height } = node.pose;
  const box = { x: x - page.x, y: y - page.y, width, height };
  const role = parent === undefined ? undefined : diagramContainerOf(parent as never)?.role;
  const container = role === 'container' || role === 'lane' ? { container: parent!.id } : {};
  const frame = turnOf(node.pose);
  const plot = plotRootOf(node);
  if (plot !== null) return { kind: 'plot', id: node.id, box, ...container, ...frame, data: plot.data };
  const sequence = sequenceRootOf(node as never);
  return sequence === null ? null : { kind: 'sequence', id: node.id, box, ...container, ...frame, data: sequence.sequence };
}

/** The turn and the linear part of `pose`, each only when it is not the identity. */
function turnOf(pose: { rotation?: number; transform?: PoseLinear }): Pick<EmbedBase, 'rotation' | 'transform'> {
  const transform = poseLinearOf(pose);
  return { ...(pose.rotation ? { rotation: pose.rotation } : {}), ...(transform !== null ? { transform: [...transform] as unknown as PoseLinear } : {}) };
}

/**
 * The specs of every embed on the graph pages, each placed with its page, after `graphSpecs`, which drew them and
 * which must hold every container an embed names. One in a container goes in it; any other goes in a group of its
 * own, as a plot or sequence must sit below the top of its page for the page to stay a graph page. Its turn goes on
 * the group's pose when it has one, else on the root's; its parts are in the root's frame, so they follow. The group's id is
 * minted free of `taken`, every id the document's other specs use, and of every embed's specs; each minted id joins
 * `taken`.
 */
export function embedSpecs(
  pages: readonly { page: GraphPage; at: PlacedPage }[], graphSpecs: readonly DiagramSpec[], draw: Draw, taken: Set<string>,
): DiagramSpec[] {
  if (!pages.some(({ page }) => (page.embeds ?? []).length > 0)) return [];
  const world = worldPosesOf(graphSpecs as never, RIGID_POSE_COMPOSITION) as Map<string, RectPose>;
  const drawn: { embed: PageEmbed; box: RectPose; parent?: string; specs: DiagramSpec[] }[] = [];
  for (const { page, at } of pages) {
    for (const embed of page.embeds ?? []) {
      const box = { x: embed.box.x + at.x, y: embed.box.y + at.y, width: embed.box.width, height: embed.box.height };
      const holder = embed.container !== undefined ? world.get(embed.container) : undefined;
      const local: RectPose = holder !== undefined ? { ...box, x: box.x - holder.x, y: box.y - holder.y } : { ...box, x: 0, y: 0 };
      const specs = embed.kind === 'plot'
        ? plotSpecs(embed.data, {
          id: embed.id, box: local, theme: plotThemeOf(draw.theme), ...(draw.measure ? { measure: plotMeasureOf(draw.measure) } : {}),
        }) as unknown as DiagramSpec[]
        : sequenceSpecs(embed.data, { id: embed.id, at: { x: local.x, y: local.y }, theme: draw.theme, ...(draw.measure ? { measure: draw.measure } : {}) });
      for (const s of specs) if (s.id !== undefined) taken.add(s.id);
      drawn.push({ embed, box, ...(holder !== undefined ? { parent: embed.container! } : {}), specs });
    }
  }
  const out: DiagramSpec[] = [];
  for (const { embed, box, parent: holder, specs } of drawn) {
    const frame = turnOf(embed);
    let parent = holder;
    if (parent === undefined) {
      parent = freshId(embedGroupBase(embed.id), taken, { from: 2, bare: true });
      taken.add(parent);
      // The group takes the size the root is drawn at, a sequence's from its layout, so both turn about one center.
      const root = specs.find((s) => s.id === embed.id)!.pose as RectPose;
      out.push({ kind: 'group', id: parent, layer: 'main', pose: { ...box, width: root.width, height: root.height, ...frame }, data: {} } as never);
    }
    const onRoot = holder !== undefined ? frame : {};
    out.push(...specs.map((s) => (s.id === embed.id ? { ...s, parent: parent as never, pose: { ...(s.pose as RectPose), ...onRoot } } : s)));
  }
  return out;
}
