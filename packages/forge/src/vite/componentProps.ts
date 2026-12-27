import type ts from 'typescript';

/** One prop of a component, as `propsOf` reads it. */
export interface ComponentProp {
  /** The union's own symbol for a prop every member has, else the first declaring member's. */
  symbol: ts.Symbol;
  /** Every declaring member's symbol, in member order: `[symbol]` for a shared prop. */
  symbols: ts.Symbol[];
  /** Each declaring member's own symbol, in member order, for a shared prop too. */
  own: ts.Symbol[];
  /** Whether every member of a union of prop types has the prop. */
  shared: boolean;
}

/** A component's props: for a union of prop types, every member's, each read once. */
export function propsOf(checker: ts.TypeChecker, props: ts.Type): ComponentProp[] {
  const whole = checker.getApparentType(checker.getNonNullableType(props));
  if (!whole.isUnion()) return checker.getPropertiesOfType(whole).map((symbol) => ({ symbol, symbols: [symbol], own: [symbol], shared: true }));
  const members = whole.types.map((member) => checker.getPropertiesOfType(checker.getApparentType(member)));
  const out = new Map<string, ComponentProp>();
  for (const symbol of members.flat()) {
    const name = symbol.getName();
    if (out.has(name)) continue;
    const declaring = members.flatMap((member) => member.filter((prop) => prop.getName() === name));
    const shared = declaring.length === members.length;
    const merged = (shared && checker.getPropertyOfType(whole, name)) || symbol;
    out.set(name, { symbol: merged, symbols: shared ? [merged] : declaring, own: declaring, shared });
  }
  return [...out.values()];
}
