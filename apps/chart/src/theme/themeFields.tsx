import { themeValue, type ThemeBoxField, type ThemePath } from '@weasel-js/diagram';
import { PropertyField } from '@weasel-js/ui/components/Properties';
import type { ReactElement } from 'react';
import type { ThemeEdit } from './useThemeEdit';

/** A color as the theme keeps it: `#rrggbb` when opaque, else `#rrggbbaa`. */
const stored = (hex: string): string => (/^#[0-9a-f]{8}$/i.test(hex) && hex.slice(7).toLowerCase() === 'ff' ? hex.slice(0, 7) : hex);

/** One theme color, live as it is dragged. */
export function ThemeColor({ edit, path, label }: { edit: ThemeEdit; path: ThemePath; label: string }): ReactElement {
  return (
    <PropertyField
      kind="color" label={label} alpha value={themeValue(edit.theme, path) as string}
      onInput={(hex) => edit.input(path, stored(hex))} onChange={(hex) => edit.commit(path, stored(hex))}
      onCancel={edit.cancel}
    />
  );
}

const BOX_FIELDS: readonly (readonly [ThemeBoxField, string])[] = [
  ['fill', 'fill'], ['stroke', 'stroke'], ['text', 'text'], ['header', 'header'], ['headerText', 'header text'],
];
/** Fields a box shows only where its style sets them: unset, the header follows the stroke and fill shown. */
const SET_ONLY = new Set<ThemeBoxField>(['header', 'headerText']);

/** A box's fill, stroke, and text colors, and its header's where the theme sets them, labeled after `name`. */
export function ThemeBox({
  edit, at, name, showFill = true,
}: { edit: ThemeEdit; at: readonly (string | number)[]; name: string; showFill?: boolean }): ReactElement {
  const path = (field: ThemeBoxField) => [...at, field] as unknown as ThemePath;
  return (
    <>
      {BOX_FIELDS.filter(([field]) => (showFill || field !== 'fill')
        && (!SET_ONLY.has(field) || themeValue(edit.theme, path(field)) !== undefined)).map(([field, label]) => (
        <ThemeColor key={field} edit={edit} path={path(field)} label={`${name} ${label}`} />
      ))}
    </>
  );
}
