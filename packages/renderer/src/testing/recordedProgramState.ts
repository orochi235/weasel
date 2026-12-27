import { vertexInputs } from './vertexInputs';

const VERTEX_SHADER = 0x8B31;

export function namesOf(table: Map<unknown, Map<string, number>>, program: unknown): Map<string, number> {
  let names = table.get(program);
  if (!names) table.set(program, names = new Map());
  return names;
}

/** What a link fixed of a program's inputs: each name's location and the locations it spans, where the attached
 *  vertex shader's inputs could be read. */
interface LinkedInputs {
  readonly locations: Map<string, number>;
  /** Every location an input spans, `null` where the inputs are unknown and every location may be one. */
  readonly spanned: ReadonlySet<number> | null;
}

/** The locations a link gives `source`'s inputs: a layout location first, then a bound one, then the lowest free
 *  run; `null` where the inputs cannot be read. */
function linkInputs(source: string, bound: ReadonlyMap<string, number>): LinkedInputs | null {
  const inputs = vertexInputs(source);
  if (!inputs) return null;
  const locations = new Map<string, number>();
  const spanned = new Set<number>();
  const place = (name: string, at: number, slots: number) => {
    locations.set(name, at);
    for (let i = 0; i < slots; i++) spanned.add(at + i);
  };
  const free = inputs.filter(({ name, location, slots }) => {
    const at = location ?? bound.get(name);
    if (at === undefined) return true;
    place(name, at, slots);
    return false;
  });
  for (const { name, slots } of free) {
    let at = 0;
    while (Array.from({ length: slots }, (_, i) => at + i).some((i) => spanned.has(i))) at++;
    place(name, at, slots);
  }
  return { locations, spanned };
}

/**
 * Each program's attribute locations: those bound for its next link, and those its last link fixed. A link reads
 * the inputs of the vertex shader attached at the time, from the source it held then; where there is none, or it
 * cannot be read, a name's location is the one bound, or the lowest free one at its first lookup.
 */
export function recordAttributes() {
  const bindings = new Map<unknown, Map<string, number>>();
  const linked = new Map<unknown, LinkedInputs>();
  let vertexShaders = new WeakSet<object>();
  let sources = new WeakMap<object, string>();
  const attached = new Map<unknown, Set<object>>();
  return {
    createShader(shader: object, type: unknown) {
      if (type === VERTEX_SHADER) vertexShaders.add(shader);
    },
    shaderSource(shader: object, source: string) {
      sources.set(shader, source);
    },
    attach(program: unknown, shader: object) {
      let shaders = attached.get(program);
      if (!shaders) attached.set(program, shaders = new Set());
      shaders.add(shader);
    },
    detach(program: unknown, shader: object) {
      attached.get(program)?.delete(shader);
    },
    bind(program: unknown, name: string, index: number) {
      namesOf(bindings, program).set(name, index);
    },
    link(program: unknown) {
      const bound = new Map(bindings.get(program));
      const vertex = [...attached.get(program) ?? []].find((shader) => vertexShaders.has(shader));
      const source = vertex && sources.get(vertex);
      linked.set(program, (source !== undefined && linkInputs(source, bound)) || { locations: bound, spanned: null });
    },
    remove(program: unknown) {
      bindings.delete(program);
      linked.delete(program);
      attached.delete(program);
    },
    /** A lost context's programs and shaders are gone, and what was bound, attached or linked with them. */
    lose() {
      bindings.clear();
      linked.clear();
      attached.clear();
      vertexShaders = new WeakSet();
      sources = new WeakMap();
    },
    /** The locations the last link of `program` gave its inputs, `null` where they are unknown. */
    inputs(program: unknown): ReadonlySet<number> | null {
      return linked.get(program)?.spanned ?? null;
    },
    location(program: unknown, name: string) {
      let entry = linked.get(program);
      if (!entry) linked.set(program, entry = { locations: new Map(), spanned: null });
      const names = entry.locations;
      let index = names.get(name);
      if (index === undefined) {
        if (entry.spanned) return -1;
        const taken = new Set(names.values());
        for (index = 0; taken.has(index); index++);
        names.set(name, index);
      }
      return index;
    },
  };
}

/** Each program's uniform locations, minted by `mint` at a name's first lookup after a link: linking again
 *  invalidates the earlier ones, as WebGL's does. */
export function recordUniforms(mint: () => number) {
  const locations = new Map<unknown, Map<string, number>>();
  return {
    link(program: unknown) { locations.delete(program); },
    remove(program: unknown) { locations.delete(program); },
    lose() { locations.clear(); },
    location(program: unknown, name: string) {
      const names = namesOf(locations, program);
      let location = names.get(name);
      if (location === undefined) names.set(name, location = mint());
      return location;
    },
  };
}

/** Drop a deleted program's `tables`: at once, or, as WebGL defers deleting the program in use (`current`), once
 *  another replaces it. */
export function recordDeletions(current: () => unknown, tables: readonly { remove(program: unknown): void }[]) {
  let deferred: unknown = null;
  const drop = (program: unknown) => { for (const table of tables) table.remove(program); };
  return {
    delete(program: unknown) {
      if (program && program === current()) deferred = program;
      else drop(program);
    },
    use(program: unknown) {
      if (!deferred || program === deferred) return;
      drop(deferred);
      deferred = null;
    },
    lose() { deferred = null; },
  };
}
