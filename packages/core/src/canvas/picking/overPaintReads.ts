/** What a scene source answers a walk about the paint a view laid over its containers' children. */
import { createPart, deepEqual } from '@weasel-js/registry';
import type { DrawCommand } from '@weasel-js/renderer';
import { asNodeId } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import { keepOverPaint, overPaintMeets, overPaintOf } from './overPaint';
import type { PickBroad, PickCandidate, PickSource } from './pickWalk';

/** `PickSource.overOf` over `lod`, the view's record, `viewOf` being the camera a layer is drawn through. */
export function overOfRecord<TPose>(
  lod: PickSource<TPose>['lod'], viewOf: (layer: string | undefined) => View | undefined,
): PickSource<TPose>['overOf'] {
  const paintedOver = lod?.paintedOver?.bind(lod);
  return paintedOver && ((node: PickCandidate<TPose>, broad?: PickBroad) => {
    const commands = paintedOver(node.id);
    if (commands === undefined) return null;
    const paint = overPaintOf(commands, viewOf(node.layer));
    return broad === undefined || overPaintMeets(paint, broad.box) ? paint.regions : null;
  });
}

/** The commands a view's record last answered each node with. */
const lastOf = createPart((_lod: object) => new Map<string, readonly DrawCommand[]>());

/** Hand what was measured of `id`'s text a frame ago to this frame's, where the two are alike: measuring text costs
 *  several times what comparing it does, and a painter makes it anew each frame. */
function keepText(last: Map<string, readonly DrawCommand[]>, id: string, commands: readonly DrawCommand[]): void {
  const before = last.get(id);
  if (before === commands) return;
  last.set(id, commands);
  if (before !== undefined && commands.every((c) => c.kind === 'text') && deepEqual(before, commands)) keepOverPaint(before, commands);
}

/** The nodes whose paint over their children a query in these boxes can land on, which the index, holding what the
 *  scene says and not what a view painted, knows nothing of. */
export function overPaintsMeeting<TPose>(
  lod: PickSource<TPose>['lod'], viewOf: (layer: string | undefined) => View | undefined,
  scene: { get(id: ReturnType<typeof asNodeId>): { layer: string } | undefined },
  broadFor: (layer: string | undefined) => PickBroad | null | undefined,
): string[] {
  const out: string[] = [];
  if (!lod?.overPaints) return out;
  const last = lastOf(lod);
  let listed = 0;
  for (const [id, commands] of lod.overPaints()) {
    listed++;
    keepText(last, id, commands);
    const layer = scene.get(asNodeId(id))?.layer;
    const broad = layer === undefined ? null : broadFor(layer);
    if (broad && overPaintMeets(overPaintOf(commands, viewOf(layer)), broad.box)) out.push(id);
  }
  if (last.size > 2 * listed) last.clear();
  return out;
}
