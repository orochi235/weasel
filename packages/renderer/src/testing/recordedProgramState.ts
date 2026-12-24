export function namesOf(table: Map<unknown, Map<string, number>>, program: unknown): Map<string, number> {
  let names = table.get(program);
  if (!names) table.set(program, names = new Map());
  return names;
}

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
