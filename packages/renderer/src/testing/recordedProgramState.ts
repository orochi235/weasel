export function namesOf(table: Map<unknown, Map<string, number>>, program: unknown): Map<string, number> {
  let names = table.get(program);
  if (!names) table.set(program, names = new Map());
  return names;
}

/** Each program's attribute locations: those bound for its next link, and those its last link fixed. */
export function recordAttributes() {
  const bindings = new Map<unknown, Map<string, number>>();
  const linked = new Map<unknown, Map<string, number>>();
  return {
    bind(program: unknown, name: string, index: number) {
      namesOf(bindings, program).set(name, index);
    },
    link(program: unknown) {
      linked.set(program, new Map(bindings.get(program)));
    },
    remove(program: unknown) {
      bindings.delete(program);
      linked.delete(program);
    },
    /** A lost context's programs are gone, and what was bound or linked with them. */
    lose() {
      bindings.clear();
      linked.clear();
    },
    location(program: unknown, name: string) {
      const names = namesOf(linked, program);
      let index = names.get(name);
      if (index === undefined) {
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
