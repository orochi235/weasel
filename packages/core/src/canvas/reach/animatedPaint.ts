/** Which nodes animated paint changed, which the scene's own change feed does not say. */
import type { ColorOverrideRegistry } from '@weasel-js/animator';
import type { PaintOverrides } from '../nodeDraw/paintOverrides';

/** Whether `id`'s color on either channel is a function of time, which paints anew at every frame. */
const timed = (colors: ColorOverrideRegistry, id: string): boolean =>
  typeof colors.get(id, 'fill') === 'function' || typeof colors.get(id, 'stroke') === 'function';

/**
 * The ids painted over by an animator's colors or trims since the last call, or no longer
 * painted over: those whose picture may have moved. A node whose color is a function of time is named on
 * every call, since each frame resolves it at a new time. Registry membership is read only when a registry's
 * version moves; with nothing timed and no version moved, it answers empty and asks nothing.
 */
export function createAnimatedPaintChanges(): (
  overrides: PaintOverrides | undefined,
) => readonly string[] {
  let seen: readonly unknown[] = [undefined, undefined, undefined, undefined];
  let painted: string[] = [];
  let live: string[] = [];
  return (overrides) => {
    const colors = overrides?.colorOverrides, trims = overrides?.trimOverrides;
    const now = [colors, colors?.version(), trims, trims?.version()];
    if (now.every((v, i) => v === seen[i])) return live;
    seen = now;
    const before = painted;
    const colorIds = [...(colors?.paintedIds() ?? [])];
    painted = [...new Set([...colorIds, ...(trims?.paintedIds() ?? [])])];
    live = colors === undefined ? [] : colorIds.filter((id) => timed(colors, id));
    return [...before, ...painted];
  };
}
