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
 * the inputs of the vertex shader attached at the time, from the source it last compiled; where there is none, or
 * it cannot be read, a name's location is the one bound, or the lowest free one at its first lookup.
 */
export function recordAttributes() {
  const bindings = new Map<unknown, Map<string, number>>();
  const linked = new Map<unknown, LinkedInputs>();
  let vertexShaders = new WeakSet<object>();
  let sources = new WeakMap<object, string>();
  /** The source each shader held at its last compile, which is what a link uses. */
  let compiled = new WeakMap<object, string>();
  const attached = new Map<unknown, Set<object>>();
  /** A program deleted while current: its draws still run, so what its link fixed stays until another is used. */
  let retired: unknown = null;
  const drop = (program: unknown) => {
    bindings.delete(program);
    linked.delete(program);
    attached.delete(program);
  };
  return {
    createShader(shader: object, type: unknown) {
      if (type === VERTEX_SHADER) vertexShaders.add(shader);
    },
    shaderSource(shader: object, source: string) {
      sources.set(shader, source);
    },
    compileShader(shader: object) {
      compiled.set(shader, sources.get(shader) ?? '');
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
      const source = vertex && compiled.get(vertex);
      linked.set(program, (source !== undefined && linkInputs(source, bound)) || { locations: bound, spanned: null });
    },
    /** `program` is deleted while `current` is in use. */
    remove(program: unknown, current: unknown) {
      if (program === current) retired = program;
      else drop(program);
    },
    /** `useProgram` replaces the current program. */
    use() {
      if (retired !== null) drop(retired);
      retired = null;
    },
    /** A lost context's programs and shaders are gone, and what was bound, attached or linked with them. */
    lose() {
      bindings.clear();
      linked.clear();
      attached.clear();
      retired = null;
      vertexShaders = new WeakSet();
      sources = new WeakMap();
      compiled = new WeakMap();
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

/** Each program's uniform locations, minted by `mint` at a uniform's first lookup after a link: linking again
 *  invalidates the earlier ones, as WebGL's does. An array and its element 0 are one uniform. */
export function recordUniforms(mint: () => number) {
  const locations = new Map<unknown, Map<string, number>>();
  return {
    link(program: unknown) { locations.delete(program); },
    remove(program: unknown) { locations.delete(program); },
    lose() { locations.clear(); },
    location(program: unknown, spelled: string) {
      const name = spelled.replace(/\[0\]$/, '');
      const names = namesOf(locations, program);
      let location = names.get(name);
      if (location === undefined) names.set(name, location = mint());
      return location;
    },
  };
}
