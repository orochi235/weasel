/**
 * The capability nouns: what the noun half of a tag names, with a label for chrome that groups tags by noun.
 * Matching never reads this registry, so a tag whose noun nobody registered still gates; registering gives it
 * a name to show.
 */
import { createReflectable, type PushOptions, type Reflection } from '@weasel-js/registry';
import { nounOf, type CapabilityTag } from './capabilities';
import { frozen } from './frozen';

/** One noun a capability tag may name. The registry holds a frozen copy of each, so one is changed by registering a
 *  changed copy, which its subscribers hear. */
export interface CapabilityNoun {
  /** The noun as tags spell it: `path`, or an app's namespaced `stoat:link`. */
  readonly name: string;
  /** What chrome shows for it: `Paths`. */
  readonly label: string;
  readonly description?: string;
}

/** The nouns the kit's own tags use. The ones that are node kinds share their routing kind's name. */
const SHIPPED_NOUNS: readonly CapabilityNoun[] = [
  { name: 'view', label: 'View', description: 'Where the canvas looks: pan, zoom, and measure.' },
  { name: 'node', label: 'Nodes', description: 'Nodes picked into the selection.' },
  { name: 'selection', label: 'Selection', description: 'The selected nodes, as one.' },
  { name: 'path', label: 'Paths' },
  { name: 'shape', label: 'Shapes', description: 'Rects, ellipses, polygons, stars, lines, and images.' },
  { name: 'text', label: 'Text' },
  { name: 'anchors', label: 'Anchors', description: "A path's anchors and handles." },
  { name: 'stroke', label: 'Strokes' },
  { name: 'page', label: 'Page', description: 'The page extents.' },
  { name: 'scene', label: 'Scene', description: "The scene's structure: adding, removing, grouping, and ordering nodes." },
  { name: 'rig', label: 'Rigs', description: 'Bones and their weights.' },
  { name: 'color', label: 'Color' },
  { name: 'fill', label: 'Fill' },
];

const NOUNS = createReflectable<CapabilityNoun>({ name: 'capability nouns' });

// The shipped nouns go in on first use, not at module load, as the export registry's do.
let seeded = false;
function seed(): void {
  if (seeded) return;
  seeded = true;
  for (const noun of SHIPPED_NOUNS) NOUNS.push(noun.name, frozen({ ...noun }), { source: 'kit', fallback: true });
}

/** Every registered noun, keyed by name. */
export const capabilityNounRegistry: Reflection<CapabilityNoun> = {
  name: NOUNS.name,
  get: (name) => { seed(); return NOUNS.get(name); },
  has: (name) => { seed(); return NOUNS.has(name); },
  entries: () => { seed(); return NOUNS.entries(); },
  subscribe: (listener) => { seed(); return NOUNS.subscribe(listener); },
  getVersion: () => { seed(); return NOUNS.getVersion(); },
};

/** Register a noun: a frozen copy of `noun`, so a later change to the object passed in reaches no reader. Returns a
 *  disposer. Registering a name already held overrides it, a shipped one included. */
export function registerCapabilityNoun(noun: CapabilityNoun, options?: Pick<PushOptions, 'fallback'>): () => void {
  seed();
  return NOUNS.push(noun.name, frozen({ ...noun }), options);
}

/** The registered noun `tag` names, or `undefined` when nobody registered it. */
export function capabilityNounOf(tag: CapabilityTag): CapabilityNoun | undefined {
  return capabilityNounRegistry.get(nounOf(tag));
}
