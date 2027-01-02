/**
 * Editing a theme as a value: every edit returns a new theme and leaves the
 * one it was given alone, so a shipped theme is never changed.
 */
import { DIAGRAM_THEMES } from './themes';
import { DIAGRAM_ROLES, defaultRoleStyle, type DiagramTheme } from './types';
import { getOwn } from '@weasel-js/registry';
import { diagramThemeErrors } from './themeFile';

/** A color of a box's style: its fill, stroke and text, and its header band's and header text's. */
export type ThemeBoxField = 'fill' | 'stroke' | 'text' | 'header' | 'headerText';

/** Where one value sits in a {@link DiagramTheme}. */
export type ThemePath =
  | readonly ['roles', string, ThemeBoxField]
  | readonly ['edge', 'stroke' | 'label']
  | readonly ['label', 'fill']
  | readonly ['container', ThemeBoxField]
  | readonly ['lane', 'header', ThemeBoxField]
  | readonly ['lane', 'bodies', number, ThemeBoxField]
  | readonly ['page']
  | readonly ['font', 'family']
  | readonly ['font', 'size']
  | readonly ['series', number];

/** Whether `theme` is one of {@link DIAGRAM_THEMES} itself, which no edit may change. */
export const isShippedTheme = (theme: DiagramTheme): boolean => getOwn(DIAGRAM_THEMES, theme.id) === theme;

/** A custom copy of `theme`, named "<name> (edited)", for a document to keep and change. */
export function forkTheme(theme: DiagramTheme): DiagramTheme {
  return { ...structuredClone(theme), id: `${theme.id}-edited`, name: `${theme.name} (edited)` };
}

/** `theme` when it is already a custom theme, else a fork of it: what the first edit to a shipped
 *  theme starts from. */
export const editableTheme = (theme: DiagramTheme): DiagramTheme => (isShippedTheme(theme) ? forkTheme(theme) : theme);

/** The value at `path` in `theme`. */
export function themeValue(theme: DiagramTheme, path: ThemePath): unknown {
  let at: unknown = theme;
  for (const key of path) at = at !== null && typeof at === 'object' && Object.hasOwn(at, key) ? (at as Record<string | number, unknown>)[key] : undefined;
  return at;
}

function setIn(at: unknown, path: readonly (string | number)[], value: unknown): unknown {
  if (path.length === 0) return value;
  const [key, ...rest] = path;
  if (Array.isArray(at)) {
    const copy = [...at];
    copy[key as number] = setIn(copy[key as number], rest, value);
    return copy;
  }
  const obj = (at ?? {}) as Record<string, unknown>;
  return { ...obj, [key!]: setIn(Object.hasOwn(obj, key!) ? obj[key!] : undefined, rest, value) };
}

/** Throws unless every step of `path` but the last is already in `theme`, and a last step into an
 *  array is a whole index no further than its end. */
function assertSettable(theme: DiagramTheme, path: ThemePath): void {
  let at: unknown = theme;
  path.forEach((key, i) => {
    const last = i === path.length - 1;
    const ok = Array.isArray(at)
      ? Number.isInteger(key) && (key as number) >= 0 && (key as number) < at.length + (last ? 1 : 0)
      : at !== null && typeof at === 'object' && (last || Object.hasOwn(at, key));
    if (!ok) throw new RangeError(`setThemeValue: theme '${theme.id}' has no ${path.slice(0, i + 1).join('.')}`);
    if (!last) at = Array.isArray(at) ? at[key as number] : getOwn(at as Record<string, unknown>, key as string);
  });
}

/** `next`, unless it fails a check `theme` passes (`diagramThemeErrors`), which throws a `RangeError`:
 *  a document saving it would read back another theme. */
function checked(edit: string, theme: DiagramTheme, next: DiagramTheme): DiagramTheme {
  const errors = diagramThemeErrors(next);
  if (errors.length === 0) return next;
  const had = new Set(diagramThemeErrors(theme));
  const added = errors.filter((e) => !had.has(e));
  if (added.length > 0) throw new RangeError(`${edit}: theme '${theme.id}' would not check (${added.slice(0, 3).join('; ')})`);
  return next;
}

/** `theme` with `value` at `path`; everything else shared with it. Throws a `RangeError` on a path
 *  through a role, a lane body or a series color the theme lacks, past appending one series color
 *  ({@link addThemeRole} makes a role), and on a value the theme checker refuses. */
export function setThemeValue(theme: DiagramTheme, path: ThemePath, value: string | number): DiagramTheme {
  assertSettable(theme, path);
  return checked('setThemeValue', theme, setIn(theme, path, value) as DiagramTheme);
}

/** Every role `theme` styles with the name a picker shows: the shipped roles first, in their order,
 *  then the theme's own. */
export function themeRoles(theme: DiagramTheme): { id: string; label: string }[] {
  const shipped = new Map<string, string>(DIAGRAM_ROLES.map((r) => [r.id, r.label]));
  const ids = [...DIAGRAM_ROLES.map((r) => r.id as string).filter((id) => Object.hasOwn(theme.roles, id)),
    ...Object.keys(theme.roles).filter((id) => !shipped.has(id))];
  return ids.map((id) => ({ id, label: (theme.roleLabels && getOwn(theme.roleLabels, id)) ?? shipped.get(id) ?? id }));
}

const slug = (label: string): string => label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'role';

/** `theme` with a role named `label`, in the default role's colors, and the id it was given. Throws
 *  a `RangeError` on an empty label. */
export function addThemeRole(theme: DiagramTheme, label: string): { theme: DiagramTheme; id: string } {
  const base = slug(label);
  let id = base;
  for (let n = 2; Object.hasOwn(theme.roles, id); n++) id = `${base}-${n}`;
  const next = { ...theme, roles: { ...theme.roles, [id]: { ...defaultRoleStyle(theme) } }, roleLabels: { ...theme.roleLabels, [id]: label } };
  return { theme: checked('addThemeRole', theme, next), id };
}

/** `theme` with role `id` shown as `label`. The id, which shapes name the role by, stays. Throws a
 *  `RangeError` on an empty label. */
export const renameThemeRole = (theme: DiagramTheme, id: string, label: string): DiagramTheme =>
  (Object.hasOwn(theme.roles, id) ? checked('renameThemeRole', theme, { ...theme, roleLabels: { ...theme.roleLabels, [id]: label } }) : theme);

/** `theme` without role `id`; its shapes fall to the default role when the theme is next applied.
 *  The default role stays: `theme` comes back unchanged. */
export function removeThemeRole(theme: DiagramTheme, id: string): DiagramTheme {
  if (id === theme.defaultRole || !Object.hasOwn(theme.roles, id)) return theme;
  const { [id]: _, ...roles } = theme.roles;
  const { [id]: __, ...labels } = theme.roleLabels ?? {};
  return { ...theme, roles, ...(theme.roleLabels ? { roleLabels: labels } : {}) };
}
