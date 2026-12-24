/** The page as the stream holds it so far, for a raster that draws onto it: every command before one, less what was left out. */
import type { DrawCommand, GroupDrawCommand, TextDrawCommand } from '@weasel-js/renderer';

/** One list on the way down to the command being written; `group` holds it, except for the page's own. */
export interface TrailStep {
  cmds: readonly DrawCommand[];
  at: number;
  group?: GroupDrawCommand;
}

/**
 * What the stream holds of each command left out of it, whole (`null`) or in part. Keyed by where the command
 * is, its index in every list down to it, since one command object can be drawn in several places.
 */
export type Dropped = Map<string, DrawCommand | null>;

interface Written {
  trail: readonly TrailStep[];
  dropped: Dropped;
}

const placeOf = (trail: readonly TrailStep[]) => trail.map((s) => s.at).join('/');

/** `parts` as one command, or `null` for none. */
export function asOne(parts: readonly DrawCommand[]): DrawCommand | null {
  return parts.length > 1 ? { kind: 'group', children: [...parts] } : parts[0] ?? null;
}

/** Notes that the stream holds only `left` of the command being written. */
export function drop(ctx: Written, left: DrawCommand | null = null): void {
  ctx.dropped.set(placeOf(ctx.trail), left);
}

/**
 * What the stream holds of `parts`, the last list written to stand for some of the command being written, or
 * `null` when it holds all of them. Forgets what it knew of them, as the next such list takes their places.
 */
export function leftOfParts(ctx: Written, parts: readonly DrawCommand[]): DrawCommand[] | null {
  const under = `${placeOf(ctx.trail)}/`;
  const lost = [...ctx.dropped.keys()].filter((k) => k.startsWith(under));
  if (lost.length === 0) return null;
  const left = kept(parts, ctx.dropped, under);
  for (const k of lost) ctx.dropped.delete(k);
  return left;
}

/**
 * The page cut off after the command being written: everything before it, inside the groups it sits in,
 * less what `dropped` holds.
 */
export function pageThrough(trail: readonly TrailStep[], dropped: Dropped): DrawCommand[] {
  let tail: DrawCommand[] = [];
  for (let i = trail.length - 1; i >= 0; i--) {
    const { cmds, at, group } = trail[i]!;
    const under = i === 0 ? '' : `${placeOf(trail.slice(0, i))}/`;
    const list = [...kept(cmds.slice(0, at), dropped, under), ...(tail.length ? tail : [cmds[at]!])];
    tail = group ? [{ ...group, children: list }] : list;
  }
  return tail;
}

/** `cmds`, whose places start with `under`, as the stream holds them, at any depth. */
function kept(cmds: readonly DrawCommand[], dropped: Dropped, under: string): DrawCommand[] {
  if (dropped.size === 0) return [...cmds];
  const out: DrawCommand[] = [];
  for (const [i, cmd] of cmds.entries()) {
    const place = `${under}${i}`;
    const left = dropped.get(place);
    if (left !== undefined) {
      if (left) out.push(left);
    } else if (cmd.kind === 'group') out.push({ ...cmd, children: kept(cmd.children, dropped, `${place}/`) });
    else if (cmd.kind === 'text-layer') {
      const texts = kept(cmd.texts, dropped, `${place}/`);
      const isText = (c: DrawCommand): c is TextDrawCommand => c.kind === 'text';
      out.push(texts.every(isText) ? { ...cmd, texts } : { kind: 'group', children: texts });
    } else out.push(cmd);
  }
  return out;
}
