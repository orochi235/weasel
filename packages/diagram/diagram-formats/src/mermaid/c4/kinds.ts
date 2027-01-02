/**
 * C4's element kinds, as the macro naming each and the shape it reads into:
 * its outline, theme role, and the `<<kind>>` row that names it again on write.
 */
import type { Outline, Row, RowTextStyle } from '@weasel-js/diagram';
import { wrapped } from '../common/text';

/** An element: what it is, whether it is a store or a queue of that, and whether it is outside the system. */
export interface C4Kind {
  base: 'person' | 'system' | 'container' | 'component';
  variant?: 'db' | 'queue';
  external: boolean;
}

const cap = (s: string): string => s[0]!.toUpperCase() + s.slice(1);

/** The element macros: `Person`, `SystemDb_Ext`, `ContainerQueue`, … */
const ELEMENT = /^(Person|System|Container|Component)(Db|Queue)?(_Ext)?$/;

/** The kind an element macro names, or null for a macro that is not an element. */
export function kindOfMacro(macro: string): C4Kind | null {
  const m = ELEMENT.exec(macro);
  if (m === null || (m[1] === 'Person' && m[2] !== undefined)) return null;
  return {
    base: m[1]!.toLowerCase() as C4Kind['base'], external: m[3] !== undefined,
    ...(m[2] !== undefined ? { variant: m[2].toLowerCase() as 'db' | 'queue' } : {}),
  };
}

/** The macro naming `kind`. */
export function macroOf(kind: C4Kind): string {
  return `${cap(kind.base)}${kind.variant !== undefined ? cap(kind.variant) : ''}${kind.external ? '_Ext' : ''}`;
}

/** Whether an element of `kind` carries a technology: containers and components do. */
export const hasTechnology = (kind: C4Kind): boolean => kind.base === 'container' || kind.base === 'component';

/** The text of the row naming `kind`: `external_system_db`. */
export const stereotypeOf = (kind: C4Kind): string =>
  `${kind.external ? 'external_' : ''}${kind.base}${kind.variant !== undefined ? `_${kind.variant}` : ''}`;

/** The kind a `<<…>>` row names, or null, for one naming a kind no macro does (`<<person_db>>`) too. */
export function kindOfStereotype(text: string): C4Kind | null {
  const m = /^<<(external_)?(person|system|container|component)(?:_(db|queue))?>>$/.exec(text);
  if (m === null) return null;
  return kindOfMacro(`${cap(m[2]!)}${m[3] !== undefined ? cap(m[3]) : ''}${m[1] !== undefined ? '_Ext' : ''}`);
}

/** The outline an element of `kind` is drawn in. */
export const outlineOf = (kind: C4Kind): Outline =>
  (kind.base === 'person' ? 'person' : kind.variant === 'db' ? 'cylinder' : kind.variant === 'queue' ? 'queue' : 'roundRect');

/** The theme role an element is drawn in: `muted` outside the system, else `accent`. */
export const roleOf = (kind: C4Kind): string => (kind.external ? 'muted' : 'accent');

/** An element's box is at least this wide, so a description wraps rather than stretching it. */
export const ELEMENT_WIDTH = 200;
const SMALL: RowTextStyle = { fontSize: 10 };
const BOLD: RowTextStyle = { bold: true };

/** An element's rows: its `<<kind>>`, its name in bold, its `[technology]`, and its description, wrapped. */
export function elementRows(kind: C4Kind, name: string, technology: string | undefined, description: string | undefined): Row[] {
  return [
    { kind: 'label', text: `<<${stereotypeOf(kind)}>>`, style: SMALL },
    { kind: 'label', text: name, style: BOLD },
    ...(technology !== undefined && technology !== '' ? [{ kind: 'label' as const, text: `[${technology}]`, style: SMALL }] : []),
    ...wrapped(description ?? '').map((text): Row => ({ kind: 'label', text })),
  ];
}

/** For each text line of `rows`, as `rowLines` lists them, whether it is in the small type {@link elementRows} sets a
 *  technology in. */
export const smallLines = (rows: readonly Row[]): boolean[] => rows
  .filter((r) => r.kind === 'label' || r.kind === 'header' || r.kind === 'field')
  .map((r) => r.kind === 'label' && r.style?.fontSize === SMALL.fontSize);

/** An element's parts again from its rows, `warn` hearing of a kind row naming a kind C4 lacks; a box with no `<<kind>>` row is a system, or a person, store, or queue by its outline. Where `small` is given, a
 *  `[technology]` line is one only in small type, so a description that reads `[x]` stays one. */
export function elementParts(lines: readonly string[], outline: Outline | undefined, role: string | undefined, warn: (m: string) => void, small?: readonly boolean[]) {
  const person = /^<<(external_)?person_(?:db|queue)>>$/.exec(lines[0] ?? '');
  if (person !== null) warn('Mermaid C4 has no store or queue of people; they were written as people.');
  const named = person !== null ? { base: 'person' as const, external: person[1] !== undefined } : kindOfStereotype(lines[0] ?? '');
  const rest = named !== null ? lines.slice(1) : lines;
  const kind: C4Kind = named ?? {
    base: outline === 'person' || outline === 'actor' ? 'person' : 'system', external: role === 'muted',
    ...(outline === 'cylinder' ? { variant: 'db' as const } : outline === 'queue' ? { variant: 'queue' as const } : {}),
  };
  const tech = small === undefined || small[lines.length - rest.length + 1] === true ? /^\[(.*)\]$/s.exec(rest[1] ?? '') : null;
  const first = lines.length - rest.length;
  const faceAt = (i: number): RowTextStyle | undefined =>
    (i < first ? SMALL : i === first ? BOLD : i === first + 1 && tech !== null && hasTechnology(kind) ? SMALL : undefined);
  return {
    kind, name: rest[0] ?? '', technology: tech?.[1],
    description: rest.slice(tech !== null ? 2 : 1).join(' '),
    /** The face {@link elementRows} sets each line's part in when it is read back, unset for none. */
    faces: lines.map((_, i) => faceAt(i)),
  };
}
