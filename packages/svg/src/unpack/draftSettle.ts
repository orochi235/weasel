/** Which drafts become nodes, and which path effects open live: decided once, before anything measures, wraps, or adds them. */
import type { PathEffectDerivations } from '@weasel-js/core';
import type { SvgSceneDraft } from './unpack';

/** The drafts that become nodes, in order, and the ids of the effect groups among them that open live. */
export interface SettledDrafts<TData> {
  readonly drafts: readonly SvgSceneDraft<TData>[];
  readonly live: ReadonlySet<string>;
}

/**
 * Settle `drafts`. What a live effect was drawn as goes, since the effect draws in its place; its children stay. An effect that is not live, and
 * a group that held something, go when nothing under them stays; a group that held nothing to begin with was kept empty on purpose.
 */
export function settleDrafts<TData>(
  drafts: readonly SvgSceneDraft<TData>[], pathEffects: PathEffectDerivations | null | undefined,
): SettledDrafts<TData> {
  const live = liveEffectsOf(drafts, pathEffects);
  const parents = new Set(drafts.map((d) => d.parentId));
  const replaced = new Set<string>();
  for (const d of drafts) if (d.parentId !== null && ((live.has(d.parentId) && !d.besideEffect) || replaced.has(d.parentId))) replaced.add(d.id);
  const kept = new Set<string>();
  /** The parents of what stays. Children come after their parents, so going backward meets them first. */
  const holding = new Set<string | null>();
  for (const d of [...drafts].reverse()) {
    if (replaced.has(d.id)) continue;
    const emptyOnPurpose = d.kind === 'group' && !d.effect && !parents.has(d.id);
    if (d.kind !== 'mark' && !live.has(d.id) && !holding.has(d.id) && !emptyOnPurpose) continue;
    kept.add(d.id);
    holding.add(d.parentId);
  }
  return { drafts: drafts.filter((d) => kept.has(d.id)), live };
}

/**
 * The effect groups of `drafts` that open live, decided in draft order: one whose every source will be a
 * node. A leaf is one where each effect group around it has been decided and fell back; an effect group is
 * one where it opened live earlier and no effect around it did. Anything else, a group or a missing id,
 * is none.
 */
function liveEffectsOf(drafts: readonly SvgSceneDraft<unknown>[], pathEffects: PathEffectDerivations | null | undefined): Set<string> {
  const live = new Set<string>();
  if (!pathEffects) return live;
  const byId = new Map(drafts.map((d) => [d.id, d]));
  const parentOf = (d: SvgSceneDraft<unknown>) => (d.parentId === null ? undefined : byId.get(d.parentId));
  /** Whether live (`true`) or fallen back (`false`), by effect group, once decided. */
  const decided = new Map<string, boolean>();
  /** The effect groups `d` is part of the drawing of, whose own children are not. */
  const effectsAround = (d: SvgSceneDraft<unknown>): string[] => {
    const out: string[] = [];
    const seen = new Set<string>([d.id]);
    for (let from = d, at = parentOf(d); at && !seen.has(at.id); from = at, at = parentOf(at)) {
      seen.add(at.id);
      if (at.kind === 'group' && at.effect && !from.besideEffect) out.push(at.id);
    }
    return out;
  };
  const fellBack = (id: string): boolean => decided.get(id) === false;
  const willBe = (id: string): boolean => {
    const src = byId.get(id);
    if (!src) return false;
    const around = effectsAround(src);
    if (src.kind === 'mark') return around.every(fellBack);
    return src.effect !== undefined && live.has(src.id) && around.every(fellBack);
  };
  for (const d of drafts) {
    if (d.kind !== 'group' || !d.effect) continue;
    const opens = effectsAround(d).every(fellBack) && (d.effect.sources?.every(willBe) ?? false);
    decided.set(d.id, opens);
    if (opens) live.add(d.id);
  }
  return live;
}
