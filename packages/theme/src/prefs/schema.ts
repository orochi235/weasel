import { isPrefScope, prefLeaves, prefStoredSelectors, type PrefGroup, type PrefLeaf, type PrefScope, type PrefScopeSpec } from '@weasel-js/prefs';
import { getOwn, setOwn } from '@weasel-js/registry';
import { weaselTheme, type Theme } from '../model/theme.ts';
import { aliasLeafKind, prefOfCss, tokenLeafKind, type TokenLeafKind } from './leaf.ts';
import { foldAxes, rowCssAt, tokenTable, tokenTargets, type TokenRow } from './tokens.ts';

/** The key of the group a theme's axes are chosen in: `axis.mode` is the leaf holding the mode. */
export const THEME_PREFS_AXIS = 'axis';

/** The path of the leaf that holds `axis`'s value. */
export const themeAxisPath = (axis: string): string => `${THEME_PREFS_AXIS}.${axis}`;

/** The axis a leaf at `path` holds the value of, or `undefined` for a token's leaf. */
export const themeAxisOf = (path: string): string | undefined =>
  (path.startsWith(`${THEME_PREFS_AXIS}.`) ? path.slice(THEME_PREFS_AXIS.length + 1) : undefined);

/** Whether prefs refuses `key` as a path segment: an empty one, or a canonical array index, which object key order
 *  cannot place among its siblings (`prefLeaves`). */
const isRefusedKey = (key: string): boolean => key === '' || (/^(?:0|[1-9]\d{0,9})$/.test(key) && Number(key) < 2 ** 32 - 1);

// A token's name holds only letters, digits, `-` and `_`, so a leaf key starting with this one is never a real name.
const LEAF_MARK = '~';

/** The key of the leaf editing the token `name`: its name, or the name marked where prefs refuses it as a key. */
const leafKey = (name: string): string => (isRefusedKey(name) ? `${LEAF_MARK}${name}` : name);

/** The token a leaf at `path` edits, named without `--wzl-`. */
export const themeTokenOf = (path: string): string => {
  const key = path.slice(path.indexOf('.') + 1);
  return key.startsWith(LEAF_MARK) ? key.slice(LEAF_MARK.length) : key;
};

const labeled = (text: string): string => (text === '' ? text : text[0]!.toUpperCase() + text.slice(1));

// A token group named for the axes' own key, or one prefs refuses as a key (the empty group of a name starting with
// `-`, a group named by digits), takes another; no group's own name holds a `-`, so none collides with it.
const groupKey = (group: string): string => (group === THEME_PREFS_AXIS || isRefusedKey(group) ? `${group}-tokens` : group);

/** The scope of a value that differs along `axes`, each level keyed by its axis's leaf. */
export const scopeByAxis = (axis: string, members: Record<string, unknown>): PrefScope => ({ $by: themeAxisPath(axis), $in: members });

// On its group's page a token's group prefix says nothing; its whole name stays a tag, so a filter still finds it.
const shortName = (row: TokenRow): string => (row.name.startsWith(`${row.group}-`) ? row.name.slice(row.group.length + 1) : row.name);

/**
 * A token's pref. Its scopes are the axes its CSS differs along anywhere, and
 * any its definitions ask for, each open and in the theme's axis order; a
 * token that differs along none is one plain value. Its default is the CSS
 * folded along those axes, so a store nothing was written to reads the theme.
 */
function tokenLeaf(row: TokenRow, kind: TokenLeafKind, table: ReturnType<typeof tokenTable>): PrefLeaf {
  const name = shortName(row);
  const leaf = {
    ...kind, name, description: row.description, default: undefined as unknown,
    ...(name === row.name ? {} : { tags: [row.name] }),
  } as PrefLeaf;
  const held = foldAxes(table.axes, (selection) => prefOfCss(leaf, rowCssAt(row, table.axes, selection)), scopeByAxis);
  leaf.default = prefOfCss(leaf, rowCssAt(row, table.axes, {}));
  // Auto is following the theme, which computes the value; a pin goes over it.
  leaf.auto = { on: true, value: held };
  const differs = prefStoredSelectors(held);
  const scopes = Object.keys(table.axes)
    .filter((axis) => differs.has(themeAxisPath(axis)) || row.scope?.includes(axis))
    .map((axis): PrefScopeSpec => ({ selector: themeAxisPath(axis) }));
  if (scopes.length > 0) leaf.scopes = scopes;
  if (isPrefScope(held)) leaf.defaultScope = held;
  return leaf;
}

/**
 * `theme` as a preferences schema. Under `axis`, an `enum` for each of the
 * theme's axes, set to its default. Then a page for each token group, resettable, holding
 * a leaf for every token the theme resolves and every override hook, named
 * without its group's prefix: a
 * `color`, a `number` in the token's unit, or a `string` of CSS text for what
 * neither holds, or may come to hold: a token that follows one edited as text
 * is edited as text too. A leaf is at `<group>.<token>`, the token named without
 * `--wzl-` (marked with a `~` where prefs refuses the name as a key, as a token named
 * by digits; {@link themeTokenOf} reads it back), and is scoped by the axes its value differs along.
 *
 * A token starts auto (`auto.on`), following the theme: its `auto.value` is
 * what the theme resolves the token to, already split along the axes it
 * differs by, so a store nothing was written to reads the theme as it is. Its
 * default is that value where no axis is set. An axis declares no `auto`, so
 * it is always pinned. {@link themeFromPrefs} turns what was written into a theme.
 */
export function themePrefsSchema(theme: Theme = weaselTheme): PrefGroup {
  const table = tokenTable(theme);
  const axes: Record<string, PrefLeaf> = {};
  for (const [axis, def] of Object.entries(table.axes)) {
    setOwn(axes, axis, {
      kind: 'enum',
      name: labeled(axis),
      description: '',
      default: def.default,
      options: Object.keys(def.values).map((value) => ({ value, label: labeled(value) })),
    } satisfies PrefLeaf);
  }
  const children: Record<string, PrefGroup> = { [THEME_PREFS_AXIS]: { name: 'Axes', children: axes } };
  const kinds = new Map(table.rows.map((row) => [row.name, tokenLeafKind(row)]));
  const targetsOf = tokenTargets(theme);
  for (const row of table.rows) {
    const kind = aliasLeafKind(kinds.get(row.name)!, [...targetsOf(row.name)].map((target) => kinds.get(target)!));
    const key = groupKey(row.group);
    let group = getOwn(children, key);
    if (!group) {
      group = { name: row.group === '' ? 'Ungrouped' : labeled(row.group), resettable: true, children: {} };
      setOwn(children, key, group);
    }
    setOwn(group.children, leafKey(row.name), tokenLeaf(row, kind, table));
  }
  return { name: `${labeled(theme.name)} theme`, children };
}

/** What a token's CSS refers to, as {@link themePrefsReferences} reads it. */
export interface ThemePrefsReference {
  /** The custom property referred to, `--` and all. */
  readonly property: string;
  /** The path of the leaf that edits it, where it is one of the schema's tokens. */
  readonly path?: string;
}

// CSS reads a comment as whitespace, and a function's name in any case.
const GAP = String.raw`(?:\s|/\*[\s\S]*?\*/)*`;
const WHOLE_VAR = new RegExp(String.raw`^${GAP}var\(${GAP}(--[\w-]+)${GAP}\)${GAP}$`, 'i');

/**
 * Reads a token's CSS as a reference to another custom property where the whole of it is one `var()` with no
 * fallback, and finds the leaf of `schema` that edits that property. Anything else, a `calc()` or a shadow that
 * holds a `var()` among other text included, reads as no reference.
 */
export function themePrefsReferences(schema: PrefGroup): (css: unknown) => ThemePrefsReference | undefined {
  const paths = new Map<string, string>();
  for (const path of prefLeaves(schema).keys()) if (themeAxisOf(path) === undefined) paths.set(`--wzl-${themeTokenOf(path)}`, path);
  return (css) => {
    const property = typeof css === 'string' ? WHOLE_VAR.exec(css)?.[1] : undefined;
    if (property === undefined) return undefined;
    const path = paths.get(property);
    return path === undefined ? { property } : { property, path };
  };
}
