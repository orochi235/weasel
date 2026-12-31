import type { FeaturePreset } from './features';
import { refinesRelation, type RefinesRelation } from './presetMerge';

/**
 * `listed` in the order their actions register: each preset after what it includes and ahead of the presets it
 * `refines` and what those include, ties kept in the order given. Where the two disagree, as for a preset that
 * includes one it refines, `refines` wins: an include its includer refines is not placed ahead of it. A refine cycle
 * throws, and so does a refinement no placement can honor. A preset also goes ahead of what a preset it refines
 * includes; where that alone puts it ahead of something its own includes need first, it still goes ahead.
 */
export function orderPresets(listed: readonly FeaturePreset[]): { ordered: FeaturePreset[]; refines: RefinesRelation } {
  // Each preset's id and the ids of every preset that includes it, at any depth: what a refinement of it can name.
  const parents = new Map<string, string[]>();
  for (const p of listed) for (const inner of p.includes ?? []) parents.set(inner.id, [...(parents.get(inner.id) ?? []), p.id]);
  const namesFor = (id: string, out = new Set<string>()): Set<string> => {
    if (out.has(id)) return out;
    out.add(id);
    for (const up of parents.get(id) ?? []) namesFor(up, out);
    return out;
  };
  const direct = new Map<string, Set<string>>();
  const refiners = new Map<string, FeaturePreset[]>();
  for (const p of listed) {
    const names = namesFor(p.id);
    for (const r of listed) {
      if (!r.refines?.some((id) => names.has(id))) continue;
      direct.set(r.id, (direct.get(r.id) ?? new Set()).add(p.id));
      refiners.set(p.id, [...(refiners.get(p.id) ?? []), r]);
    }
  }
  const refines = refinesRelation(direct);
  const looped = listed.filter((p) => refines(p.id, p.id)).map((p) => `"${p.id}"`);
  if (looped.length > 0) throw new Error(`[SceneCanvas] presets ${looped.join(', ')} refine each other in a cycle; a preset cannot refine one that refines it.`);

  rejectImpossible(listed, refiners, refines);

  const ordered: FeaturePreset[] = [];
  const placed = new Set<string>();
  // Presets being placed: a refiner among them would be pushed after the preset it has to go ahead of.
  const open = new Set<string>();
  const place = (p: FeaturePreset): void => {
    if (placed.has(p.id)) return;
    placed.add(p.id);
    open.add(p.id);
    for (const inner of p.includes ?? []) if (!refines(p.id, inner.id)) place(inner);
    for (const r of refiners.get(p.id) ?? []) {
      if (open.has(r.id)) throw unplaceable(r.id, p.id);
      place(r);
    }
    open.delete(p.id);
    ordered.push(p);
  };
  for (const p of listed) place(p);
  return { ordered, refines };
}

/** Throws for a preset that names another in `refines` and has to be placed behind it, whatever order they are given in. */
function rejectImpossible(
  listed: readonly FeaturePreset[], refiners: ReadonlyMap<string, readonly FeaturePreset[]>, refines: RefinesRelation,
): void {
  // Only refinements that name the preset itself: one that reaches it through a bundle is no contradiction.
  const naming = (p: FeaturePreset) => (refiners.get(p.id) ?? []).filter((r) => r.refines?.includes(p.id));
  const ahead = (p: FeaturePreset) => [...(p.includes ?? []).filter((inner) => !refines(p.id, inner.id)), ...naming(p)];
  for (const p of listed) {
    for (const r of naming(p)) {
      const seen = new Set<string>();
      const stack = [r];
      while (stack.length > 0) {
        for (const next of ahead(stack.pop()!)) {
          if (next.id === p.id) throw unplaceable(r.id, p.id);
          if (!seen.has(next.id)) { seen.add(next.id); stack.push(next); }
        }
      }
    }
  }
}

function unplaceable(refiner: string, refined: string): Error {
  return new Error(`[SceneCanvas] preset "${refiner}" refines "${refined}", but \`includes\` places "${refined}" ahead of it; a preset cannot refine one it needs placed first.`);
}
