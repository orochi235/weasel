import type ts from 'typescript';

/**
 * A component's props: for a union of prop types, every member's, each read once, the union's own symbol for a prop
 * every member has, which is `shared`.
 */
export function propsOf(checker: ts.TypeChecker, props: ts.Type): { symbol: ts.Symbol; shared: boolean }[] {
  const whole = checker.getApparentType(checker.getNonNullableType(props));
  if (!whole.isUnion()) return checker.getPropertiesOfType(whole).map((symbol) => ({ symbol, shared: true }));
  const members = whole.types.map((member) => checker.getPropertiesOfType(checker.getApparentType(member)));
  const out = new Map<string, { symbol: ts.Symbol; shared: boolean }>();
  for (const symbol of members.flat()) {
    const name = symbol.getName();
    if (out.has(name)) continue;
    const shared = members.every((member) => member.some((prop) => prop.getName() === name));
    out.set(name, { symbol: (shared && checker.getPropertyOfType(whole, name)) || symbol, shared });
  }
  return [...out.values()];
}
