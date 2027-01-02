/**
 * The unit catalog: what each unit is called, how it is written, and how it
 * reads aloud. Conversion lives in a `UnitSystem`; this is everything else a
 * unit's name decides.
 */
import { createHolds, createPart, createReflectable, type ReflectedEntry, type Reflection } from '@weasel-js/registry';

/** One way of writing a unit: `in`, or `″` where space is short. */
export interface UnitForm {
  readonly text: string;
  /** The glyph hugs the number, with no space and on the number's line: `°`, `′`, `″`, `%`. */
  readonly attaches: boolean;
  /** A glyph that sits full size on the baseline, so attached it is set smaller and raised to where `°` sits: `%`. */
  readonly raised: boolean;
  /** Other text that reads as this form: `"` for `″`, `deg` for `°`. */
  readonly aliases: readonly string[];
}

/** A unit in the catalog. */
export interface CatalogUnit {
  /** Its canonical name: `inch`. */
  readonly name: string;
  /** How it is written by default. */
  readonly symbol: UnitForm;
  /** How it is written where space is at a premium. */
  readonly compact?: UnitForm;
  /** The `Intl.NumberFormat` unit that speaks it, where `Intl` has one. */
  readonly intl?: string;
  /** Singular and plural names, for a unit `Intl` cannot name. */
  readonly spoken?: readonly [one: string, other: string];
  /** The CSS unit a number in it is written with, for a unit CSS has. */
  readonly css?: string;
}

/** A form as {@link registerUnit} takes it: bare text is a form that does not attach and has no aliases. */
export type UnitFormDefinition = string | { text: string; attaches?: boolean; raised?: boolean; aliases?: readonly string[] };

/** A unit as {@link registerUnit} takes it. */
export interface UnitDefinition {
  name: string;
  symbol: UnitFormDefinition;
  compact?: UnitFormDefinition;
  intl?: string;
  spoken?: readonly [one: string, other: string];
  css?: string;
}

function formOf(def: UnitFormDefinition): UnitForm {
  return typeof def === 'string'
    ? { text: def, attaches: false, raised: false, aliases: [] }
    : { text: def.text, attaches: def.attaches ?? false, raised: def.raised ?? false, aliases: [...(def.aliases ?? [])] };
}

function catalogUnitOf(def: UnitDefinition): CatalogUnit {
  return {
    name: def.name,
    symbol: formOf(def.symbol),
    ...(def.compact === undefined ? {} : { compact: formOf(def.compact) }),
    ...(def.intl === undefined ? {} : { intl: def.intl }),
    ...(def.spoken === undefined ? {} : { spoken: [def.spoken[0], def.spoken[1]] as const }),
    ...(def.css === undefined ? {} : { css: def.css }),
  };
}

const attached = (text: string, ...aliases: string[]): UnitFormDefinition => ({ text, attaches: true, aliases });

const BUILTIN: readonly UnitDefinition[] = [
  { name: 'millimeter', symbol: 'mm', intl: 'millimeter', css: 'mm' },
  { name: 'centimeter', symbol: 'cm', intl: 'centimeter', css: 'cm' },
  { name: 'meter', symbol: 'm', intl: 'meter' },
  { name: 'kilometer', symbol: 'km', intl: 'kilometer' },
  // A keyboard's smart quotes turn the marks typed for feet and inches into curly ones.
  { name: 'inch', symbol: 'in', compact: attached('″', '"', '”'), intl: 'inch', css: 'in' },
  { name: 'foot', symbol: 'ft', compact: attached('′', "'", '’'), intl: 'foot' },
  { name: 'yard', symbol: 'yd', intl: 'yard' },
  { name: 'mile', symbol: 'mi', intl: 'mile' },
  { name: 'point', symbol: 'pt', spoken: ['point', 'points'], css: 'pt' },
  { name: 'pixel', symbol: 'px', spoken: ['pixel', 'pixels'], css: 'px' },
  { name: 'pica', symbol: 'pc', spoken: ['pica', 'picas'], css: 'pc' },
  { name: 'quarter-millimeter', symbol: { text: 'Q', aliases: ['q'] }, spoken: ['quarter-millimeter', 'quarter-millimeters'], css: 'Q' },
  { name: 'em', symbol: 'em', css: 'em' },
  { name: 'rem', symbol: 'rem', css: 'rem' },
  { name: 'ch', symbol: 'ch', css: 'ch' },
  { name: 'vw', symbol: 'vw', css: 'vw' },
  { name: 'vh', symbol: 'vh', css: 'vh' },
  { name: 'degree', symbol: attached('°', 'deg'), intl: 'degree', css: 'deg' },
  { name: 'radian', symbol: 'rad', spoken: ['radian', 'radians'], css: 'rad' },
  { name: 'turn', symbol: 'turn', spoken: ['turn', 'turns'], css: 'turn' },
  { name: 'percent', symbol: { text: '%', attaches: true, raised: true }, intl: 'percent', css: '%' },
  { name: 'millisecond', symbol: 'ms', intl: 'millisecond', css: 'ms' },
  { name: 'second', symbol: 's', intl: 'second', css: 's' },
  { name: 'minute', symbol: 'min', intl: 'minute' },
  { name: 'hour', symbol: 'h', intl: 'hour' },
  { name: 'gram', symbol: 'g', intl: 'gram' },
  { name: 'kilogram', symbol: 'kg', intl: 'kilogram' },
  { name: 'liter', symbol: 'L', intl: 'liter' },
  { name: 'byte', symbol: 'B', intl: 'byte' },
  { name: 'kilobyte', symbol: { text: 'kB', aliases: ['KB'] }, intl: 'kilobyte' },
  { name: 'megabyte', symbol: 'MB', intl: 'megabyte' },
  { name: 'gigabyte', symbol: 'GB', intl: 'gigabyte' },
  { name: 'terabyte', symbol: 'TB', intl: 'terabyte' },
  { name: 'petabyte', symbol: 'PB', intl: 'petabyte' },
  { name: 'kibibyte', symbol: 'KiB', spoken: ['kibibyte', 'kibibytes'] },
  { name: 'mebibyte', symbol: 'MiB', spoken: ['mebibyte', 'mebibytes'] },
  { name: 'gibibyte', symbol: 'GiB', spoken: ['gibibyte', 'gibibytes'] },
  { name: 'tebibyte', symbol: 'TiB', spoken: ['tebibyte', 'tebibytes'] },
  { name: 'pebibyte', symbol: 'PiB', spoken: ['pebibyte', 'pebibytes'] },
];

/** Every text a unit is found by, once each: its name, then each form's text and aliases. */
function keysOf(u: CatalogUnit): string[] {
  return [...new Set([u.name, ...spellingsOf(u)])];
}

function spellingsOf(u: CatalogUnit): string[] {
  const forms = u.compact ? [u.symbol, u.compact] : [u.symbol];
  return forms.flatMap((f) => [f.text, ...f.aliases]);
}

/** The names live registrations hold, in the order each was first held. */
const registeredNames = createHolds<string>();

const KIT = 'kit';
const units = createReflectable<CatalogUnit>({ name: 'units' });
for (const u of BUILTIN.map(catalogUnitOf)) for (const key of keysOf(u)) units.push(key, u, { source: KIT, fallback: true });

/** The catalog by every text a unit is found by. A unit registered later shadows an earlier one and the
 *  built-ins (source `'kit'`) at every key they share. */
export const unitRegistry: Reflection<CatalogUnit> = units.reflection;

/**
 * Add a unit to the catalog, or replace one: every name, symbol, and alias it
 * gives now finds it. Returns a function that takes it back out, restoring
 * whatever it shadowed.
 */
export function registerUnit(def: UnitDefinition): () => void {
  const entry = catalogUnitOf(def);
  const releaseName = registeredNames.hold(entry.name);
  const releases = units.batch(() => keysOf(entry).map((key) => units.push(key, entry)));
  let released = false;
  return () => {
    if (released) return;
    released = true;
    units.batch(() => {
      // Before the batch tells anyone, so a listener registering the name again holds it anew, at the end.
      releaseName();
      for (const release of releases) release();
    });
  };
}

/** The unit `text` names, by its name, a form's text, or an alias. Case counts: `m` is not `M`. */
export function catalogUnit(text: string): CatalogUnit | undefined {
  return units.get(text);
}

/** The unit called `name`, whatever a symbol or alias of another unit makes that text find. */
export function unitNamed(name: string): CatalogUnit | undefined {
  return catalogUnits().find((u) => u.name === name);
}

/** The listing of a registry snapshot. Held weakly: the registry drops a snapshot on the next change, and the units
 *  released since must not stay reachable through this. */
const listingOf = createPart((from: readonly ReflectedEntry<CatalogUnit>[]): readonly CatalogUnit[] => {
  const byName = new Map<string, CatalogUnit>();
  for (const { key, live, shadowed } of from) {
    const named = [live, ...[...shadowed].reverse()].find((r) => r.value.name === key);
    if (named) byName.set(key, named.value);
  }
  const names = new Set([...BUILTIN.map((u) => u.name), ...registeredNames.keys()]);
  return Object.freeze([...names].flatMap((name) => byName.get(name) ?? []));
});

/** Every unit in the catalog, the newest registered under a name in place of a built-in or an older one of the
 *  same name: the built-ins in their order, then the rest in the order their names were first registered. A name
 *  whose every registration was released lists at the end when it is registered again. */
export function catalogUnits(): readonly CatalogUnit[] {
  return listingOf(units.entries());
}

/** How {@link unitSymbol} picks a form. */
export interface UnitSymbolOptions {
  /** The compact form, where the unit has one. */
  compact?: boolean;
}

/** Whether `text` finds `u` itself, rather than a unit registered over it at that text. */
const finds = (text: string, u: CatalogUnit): boolean => catalogUnit(text) === u;

/**
 * How the unit `text` names is written: its compact form when asked for and
 * there is one, else the form `text` is the text or an alias of, else its
 * symbol. A form whose text now finds another unit gives way to the unit's
 * other form, then to its name, then to `text`, so what is written always
 * reads back as the same unit. Text the catalog does not know is written as
 * given, and neither it nor a name attaches.
 */
export function unitSymbol(text: string, options: UnitSymbolOptions = {}): UnitForm {
  const u = catalogUnit(text);
  if (u === undefined) return formOf(text);
  const { symbol, compact } = u;
  const compactFirst = compact !== undefined && (options.compact || compact.text === text || compact.aliases.includes(text));
  const [first, second] = compactFirst ? [compact, symbol] : [symbol, compact];
  const chosen = finds(first.text, u) ? first : second !== undefined && finds(second.text, u) ? second : undefined;
  if (chosen !== undefined) return liveForm(chosen, u);
  return formOf(finds(u.name, u) ? u.name : text);
}

const liveForms = new WeakMap<UnitForm, { version: number; form: UnitForm }>();

function liveForm(form: UnitForm, unit: CatalogUnit): UnitForm {
  if (form.aliases.length === 0) return form;
  const version = unitRegistry.getVersion();
  const previous = liveForms.get(form);
  if (previous?.version === version) return previous.form;
  const aliases = form.aliases.filter((alias) => finds(alias, unit));
  const live = aliases.length === form.aliases.length ? form : { ...form, aliases };
  liveForms.set(form, { version, form: live });
  return live;
}

/** Every text that is written for the unit `text` names: each form and its aliases, less any that now finds another
 *  unit, led by what {@link unitSymbol} writes instead where no form is left to write, such as the unit's name. Just
 *  `text` for a unit the catalog does not know. */
export function unitSpellings(text: string): readonly string[] {
  const u = catalogUnit(text);
  const own = u === undefined ? [] : spellingsOf(u).filter((spelling) => finds(spelling, u));
  const written = unitSymbol(text).text;
  return own.includes(written) ? own : [written, ...own];
}

/** Every text that finds the unit `text` names, its name included (`foot`, `ft`, `′`, …). Just `text` for a unit
 *  the catalog does not know. */
export function unitTexts(text: string): readonly string[] {
  const u = catalogUnit(text);
  return u === undefined ? [text] : [...new Set([text, ...keysOf(u).filter((key) => finds(key, u))])];
}

/** Number text followed by the unit `text` names, as {@link unitSymbol} writes it: spaced when asked, unless the form attaches. */
export function withUnit(number: string, text: string | undefined, options: UnitSymbolOptions & { space?: boolean } = {}): string {
  if (text === undefined || text === '') return number;
  const shown = unitSymbol(text, options);
  return `${number}${options.space && !shown.attaches ? ' ' : ''}${shown.text}`;
}
