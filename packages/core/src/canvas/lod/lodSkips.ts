/**
 * The rung a view drew each node at, kept on the far side of a message channel from the view's own `LodState`: the
 * render worker sends what moved with each frame it paints, and the page's picks read the copy.
 */
import type { LodSkipsDelta } from '../renderWorker/wire/protocol';
import type { RungId } from './ladder';
import { nextLodGeneration, type LodState } from './lodState';

/** The rung each node a view painted elsewhere was drawn at in its last frame, and whether it skipped its children. */
export interface LodSkips {
  /** The rung `id` was drawn at: undefined for a node drawn in full over its children, or not drawn at a rung. */
  rungOf(id: string): RungId | undefined;
  /** Whether `id` was drawn at a rung that skips its children. */
  skips(id: string): boolean;
  /** Moves whenever the record does. */
  generation(): number;
}

type Drawn = { rung: RungId; skip: boolean };

/** The sending side: what each painted frame's record changed of the one it last sent. */
export function createLodSkipsDiff(): { next(state: LodState, whole?: boolean): LodSkipsDelta | undefined } {
  let sent = new Map<string, Drawn>();
  let generation: number | undefined;
  return {
    /** `whole` sends every node, marked as replacing what the page holds, for a page that may have lost a delta. */
    next(state, whole = false) {
      const now = state.generation?.();
      if (!whole && now !== undefined && now === generation) return undefined;
      generation = now;
      const held = new Map<string, Drawn>();
      for (const [id, rung, skip] of state.rungs()) held.set(id, { rung, skip });
      const enter: [string, RungId, boolean][] = [];
      for (const [id, d] of held) {
        const was = sent.get(id);
        if (whole || was?.rung !== d.rung || was.skip !== d.skip) enter.push([id, d.rung, d.skip]);
      }
      const leave: string[] = [];
      if (!whole) for (const id of sent.keys()) if (!held.has(id)) leave.push(id);
      sent = held;
      if (whole) return { replace: true, ...(enter.length > 0 ? { enter } : {}) };
      if (enter.length === 0 && leave.length === 0) return undefined;
      return { ...(enter.length > 0 ? { enter } : {}), ...(leave.length > 0 ? { leave } : {}) };
    },
  };
}

/** The receiving side, brought to each frame's delta. */
export function createLodSkips(): LodSkips & { apply(delta: LodSkipsDelta | undefined): void } {
  const rungs = new Map<string, Drawn>();
  let generation = nextLodGeneration();
  return {
    rungOf: (id) => rungs.get(id)?.rung,
    skips: (id) => rungs.get(id)?.skip === true,
    generation: () => generation,
    apply(delta) {
      if (!delta) return;
      generation = nextLodGeneration();
      if (delta.replace) rungs.clear();
      for (const id of delta.leave ?? []) rungs.delete(id);
      for (const [id, rung, skip] of delta.enter ?? []) rungs.set(id, { rung, skip });
    },
  };
}

/** Several workers' records as one canvas's, or null until each has one: each worker paints some of its layers. */
export function joinLodSkips(parts: readonly (LodSkips | null)[]): LodSkips | null {
  if (parts.length === 0 || parts.some((p) => p === null)) return null;
  if (parts.length === 1) return parts[0]!;
  const all = parts as readonly LodSkips[];
  const owner = (id: string) => all.find((p) => p.rungOf(id) !== undefined);
  let generations: number[] = [];
  let generation = nextLodGeneration();
  return {
    rungOf: (id) => owner(id)?.rungOf(id),
    skips: (id) => owner(id)?.skips(id) === true,
    generation() {
      if (generations.length !== all.length || all.some((part, i) => part.generation() !== generations[i])) {
        generations = all.map((part) => part.generation());
        generation = nextLodGeneration();
      }
      return generation;
    },
  };
}

/** Keep the joined record while the same workers paint the same ordered parts. */
export function createLodSkipsJoiner(): typeof joinLodSkips {
  let previous: readonly (LodSkips | null)[] = [];
  let joined: LodSkips | null = null;
  return (parts) => {
    if (parts.length !== previous.length || parts.some((part, i) => part !== previous[i])) {
      previous = parts;
      joined = joinLodSkips(parts);
    }
    return joined;
  };
}
