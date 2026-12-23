/**
 * Which nodes a view drew at a rung that skips their children, kept on the far side of a message channel from the
 * view's own `LodState`: the render worker sends what moved with each frame, and the page's picks read the copy.
 */
import type { LodSkipsDelta } from '../renderWorker/protocol';
import type { RungId } from './ladder';
import { nextLodGeneration, type LodState } from './lodState';

/** The nodes a view painted elsewhere drew at a rung that skips their children, as of its last frame. */
export interface LodSkips {
  /** The rung `id` was drawn at, or undefined for a node drawn at one that does not skip. */
  rungOf(id: string): RungId | undefined;
  /** Moves whenever the set does. */
  generation(): number;
}

/** The sending side: what each frame's record changed of the one before it. */
export function createLodSkipsDiff(): { next(state: LodState): LodSkipsDelta | undefined } {
  let sent = new Map<string, RungId>();
  let generation: number | undefined;
  return {
    next(state) {
      const now = state.generation?.();
      if (now !== undefined && now === generation) return undefined;
      generation = now;
      const held = new Map<string, RungId>(state.skipping());
      const enter: [string, RungId][] = [];
      for (const [id, rung] of held) if (sent.get(id) !== rung) enter.push([id, rung]);
      const leave: string[] = [];
      for (const id of sent.keys()) if (!held.has(id)) leave.push(id);
      sent = held;
      if (enter.length === 0 && leave.length === 0) return undefined;
      return { ...(enter.length > 0 ? { enter } : {}), ...(leave.length > 0 ? { leave } : {}) };
    },
  };
}

/** The receiving side, brought to each frame's delta. */
export function createLodSkips(): LodSkips & { apply(delta: LodSkipsDelta | undefined): void } {
  const rungs = new Map<string, RungId>();
  let generation = nextLodGeneration();
  return {
    rungOf: (id) => rungs.get(id),
    generation: () => generation,
    apply(delta) {
      if (!delta) return;
      generation = nextLodGeneration();
      for (const id of delta.leave ?? []) rungs.delete(id);
      for (const [id, rung] of delta.enter ?? []) rungs.set(id, rung);
    },
  };
}

/** Several workers' records as one canvas's, or null until each has one: each worker paints some of its layers. */
export function joinLodSkips(parts: readonly (LodSkips | null)[]): LodSkips | null {
  if (parts.length === 0 || parts.some((p) => p === null)) return null;
  if (parts.length === 1) return parts[0]!;
  const all = parts as readonly LodSkips[];
  return {
    rungOf(id) {
      for (const p of all) {
        const rung = p.rungOf(id);
        if (rung !== undefined) return rung;
      }
      return undefined;
    },
    generation: () => Math.max(...all.map((p) => p.generation())),
  };
}
