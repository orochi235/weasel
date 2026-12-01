import { useMemo } from 'react';
import { isPrefLeaf, type PrefLeaf } from '@weasel-js/prefs';
import { prefFieldChoices } from '@weasel-js/ui';
import { aliasChoices } from './aliasChoices';
import { nodeAt, valuePathsAt, type SchemaNode, type SchemaRoot } from '@weasel-js/prefs/edit';

/** The nodes at `targets` in `schema`, and what a reference set on them may name. */
export function useSelectedNodes(schema: SchemaRoot, targets: ReadonlyArray<string | null>, over: SchemaRoot | undefined) {
  const found = useMemo(
    () => targets.flatMap((p): Array<[string | null, SchemaNode]> => {
      const n = nodeAt(schema, p);
      return n === undefined ? [] : [[p, n]];
    }),
    [schema, targets],
  );
  const nodes = useMemo(() => found.map(([, n]) => n), [found]);
  // What the selected nodes hold themselves, which none of them is shown or enabled by.
  const ownPaths = useMemo(() => found.flatMap(([p, n]) => valuePathsAt(schema, p, n)), [schema, found]);
  // The fields of the schema a reference names into, by its own path rule: a layout's pointers name its dialog's.
  // None of the selected nodes' own fields: a reference never names what holds it.
  const fields = useMemo(() => {
    const all = over ? prefFieldChoices(over) : prefFieldChoices(schema).filter((f) => !ownPaths.includes(f.path));
    const aliases = nodes.filter((n): n is PrefLeaf => isPrefLeaf(n) && n.kind === 'alias');
    return aliases.length > 0 && aliases.length === nodes.length ? aliasChoices(over ?? schema, aliases, all) : all;
  }, [schema, over, nodes, ownPaths]);
  return { nodes, ownPaths, fields };
}
