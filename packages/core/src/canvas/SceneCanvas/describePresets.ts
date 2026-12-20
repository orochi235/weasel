import type { PresetDescription } from '@weasel-js/prefs-schema';
import { namesBuiltins, presetToolIds, type FeaturePreset } from './features';

export type { PresetDescription };

/**
 * What each key of a preset is: its name, a grouping role a bundle may hold, or a role that makes it an atom. A
 * record over every key, so a role added to `FeaturePreset` fails to compile until it is classed here.
 */
const ROLE_KINDS: Record<keyof FeaturePreset, 'name' | 'bundle' | 'atom'> = {
  id: 'name', label: 'name',
  actions: 'bundle', tools: 'bundle', includes: 'bundle',
  toolActions: 'atom', ambient: 'atom', moveBehaviors: 'atom', resizeBehaviors: 'atom',
  snapSources: 'atom', layers: 'atom', chrome: 'atom',
  chromeRules: 'atom', pathEdit: 'atom', routing: 'atom', insertNodeFactories: 'atom', insertKinds: 'atom',
  shapes: 'atom', properties: 'atom', contributions: 'atom', components: 'atom', contentHandlers: 'atom',
  build: 'atom', selection: 'atom', selectionChrome: 'atom', refines: 'atom',
};
const ATOM_ROLES = (Object.keys(ROLE_KINDS) as (keyof FeaturePreset)[]).filter((k) => ROLE_KINDS[k] === 'atom');

/** Whether a role is given: an array or plain object by what it holds, anything else by being there at all. */
function filled(v: unknown): boolean {
  if (v === undefined) return false;
  if (typeof v !== 'object' || v === null) return true;
  if (Array.isArray(v)) return v.length > 0;
  const proto: unknown = Object.getPrototypeOf(v);
  return (proto !== Object.prototype && proto !== null) || Object.keys(v).length > 0;
}

/** Whether `preset` is an atom: it holds a role beyond actions, built-in tools, and includes. */
export function isAtom(preset: FeaturePreset): boolean {
  return ATOM_ROLES.some((role) => filled(preset[role])) || (preset.tools ?? []).some((t) => !namesBuiltins(t));
}

/**
 * Every preset reachable from `sources` (keyed by the package that ships them), its includes followed, once each,
 * each after the presets it includes. A preset listed by two packages is the first's, and one only included is its
 * includer's. Two different presets sharing an id throw, as they do on a canvas.
 */
export function describePresets(sources: Readonly<Record<string, readonly FeaturePreset[]>>): PresetDescription[] {
  const out: PresetDescription[] = [];
  const seen = new Map<string, FeaturePreset>();
  const visit = (p: FeaturePreset, pkg: string): void => {
    const held = seen.get(p.id);
    if (held === p) return;
    if (held) throw new Error(`[describePresets] two different presets have the id "${p.id}"`);
    seen.set(p.id, p);
    for (const inner of p.includes ?? []) visit(inner, shipper.get(inner) ?? pkg);
    out.push({
      id: p.id,
      label: p.label ?? p.id,
      package: pkg,
      atom: isAtom(p),
      actions: (p.actions ?? []).map((a) => a.id),
      tools: presetToolIds(p),
      includes: (p.includes ?? []).map((inner) => inner.id),
    });
  };
  const shipper = new Map<FeaturePreset, string>();
  for (const [pkg, presets] of Object.entries(sources)) for (const p of presets) if (!shipper.has(p)) shipper.set(p, pkg);
  for (const [pkg, presets] of Object.entries(sources)) for (const p of presets) visit(p, pkg);
  return out;
}
