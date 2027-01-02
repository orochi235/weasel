/**
 * Holds a codec's tables to what it does: each field, or key, is set alone on a minimal item, and the output must
 * change, warn, or stay as it was, as its rule says. Each function returns its faults, a sentence each.
 */
import { deepEqual } from '../values/deepEqual';
import { coverageKeys, UNKNOWN_VOCABULARY_KEY, vocabularyWarning, type Coverage, type FieldOf, type FieldRule, type FieldValue, type KeyRule, type Vocabulary } from '../formats/coverage';
import { getOwn, hasOwnKey } from '../values/getOwn';

/** Values to set one field to. */
export interface Sample<V, T> {
  /** Values that each differ from leaving the field unset. */
  readonly changes: readonly V[];
  /** Values that mean what leaving the field unset does. */
  readonly same?: readonly V[];
  /** What else the item needs for the field to count, such as the header row that `collapsed` folds to. */
  readonly given?: Partial<T>;
}

/** A {@link Sample} for every field of `T`, and of every member where `T` is a union, as {@link Coverage} asks rules. */
export type Samples<T extends object> = { readonly [K in FieldOf<T>]-?: Sample<FieldValue<T, K>, T> };

/** What a codec gave for one item: what came out, and its warnings. */
export interface Swept {
  readonly out: unknown;
  readonly warnings: readonly string[];
  /** Set where a loss made the codec write another way than the one its table describes, such as filling a stroke's
   *  outline, so `out` says nothing of whether the field was dropped. */
  readonly fallback?: true;
}

/** Every member of a string union, checked to leave none out and name no other. */
export const membersOf = <U extends string>(members: Readonly<Record<U, true>>): U[] => Object.keys(members) as U[];

function show(value: unknown): string {
  if (typeof value === 'bigint') return `${value}n`;
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return '[unserializable value]';
  }
}

/** A vocabulary name can include punctuation joining two name segments. */
function namesKey(warning: string, key: string): boolean {
  if (key.length === 0) return false;
  const before = /[\p{L}\p{N}_][.:\-]?$/u;
  const after = /^[.:\-]?[\p{L}\p{N}_]/u;
  for (let at = warning.indexOf(key); at >= 0; at = warning.indexOf(key, at + 1)) {
    if (!before.test(warning.slice(0, at)) && !after.test(warning.slice(at + key.length))) return true;
  }
  return false;
}

/** The warnings of `now` that `before` did not give, as many times over as `now` gives each more often. */
function added(now: readonly string[], before: readonly string[]): string[] {
  const left = new Map<string, number>();
  for (const w of before) left.set(w, (left.get(w) ?? 0) + 1);
  return now.filter((w) => {
    const n = left.get(w) ?? 0;
    if (n > 0) left.set(w, n - 1);
    return n === 0;
  });
}

/** What a `lost` rule says of one value: the sentence it is reported with, or why nothing is said of it. */
type Verdict = { readonly sentence: string } | 'unset' | 'carried';

interface Probe {
  name: string;
  rule: { lost: (value: unknown) => Verdict } | 'kept' | 'warned' | 'read' | 'inert';
  sample: Sample<unknown, object>;
  run(value?: { set: unknown }): Swept;
  /** What the codec gives with the field left out, where the item sets it already. */
  unset?: Swept;
}

const sameOut = (a: Swept, b: Swept): boolean => deepEqual(a.out, b.out, { undefinedAsAbsent: true });
/** Whether `now` warns of something `before` did not. A warning it takes away says nothing of whether a value was carried. */
const warnsOver = (now: Swept, before: Swept): boolean => added(now.warnings, before.warnings).length > 0;

function probe({ name, rule, sample, run, unset }: Probe): string[] {
  const faults: string[] = [];
  const base = run();
  const outputs = (s: Swept) => !sameOut(s, base);
  // Any change of the warnings, for a value that must leave them alone.
  const changesWarnings = (s: Swept) => !deepEqual(s.warnings, base.warnings);
  const warns = (s: Swept) => warnsOver(s, base);
  const lostTo = (s: Swept, ref: Swept) => sameOut(s, ref) && !warnsOver(s, ref);
  let written = 0;
  let said = 0;
  let warned = 0;
  if (sample.changes.length === 0) faults.push(`${name}: no value to try.`);
  for (const value of sample.changes) {
    const swept = run({ set: value });
    const at = `${name} = ${show(value)}`;
    if (warns(swept)) warned++;
    if (rule === 'kept' || rule === 'warned' || rule === 'read') {
      if (outputs(swept)) written++;
      if (lostTo(swept, base) || (rule === 'read' && unset !== undefined && lostTo(swept, unset))) faults.push(`${at} is lost without a word.`);
    } else if (rule === 'inert') {
      if (outputs(swept) || changesWarnings(swept)) faults.push(`${at} is declared inert, and changed the ${outputs(swept) ? 'output' : 'warnings'}.`);
    } else {
      const verdict = rule.lost(value);
      if (verdict === 'carried') {
        if (!outputs(swept)) faults.push(`${at} is declared carried, and left the output as it was.`);
        if (warns(swept)) faults.push(`${at} is declared carried, and warned.`);
        continue;
      }
      if (verdict === 'unset') {
        if (changesWarnings(swept)) faults.push(`${at} is excused, and changed the warnings.`);
        if (outputs(swept) && !swept.fallback) faults.push(`${at} is excused, and changed the output.`);
        continue;
      }
      const { sentence } = verdict;
      said++;
      if (!swept.warnings.includes(sentence)) faults.push(`${at} is declared lost, and nothing said so.`);
      else if (base.warnings.includes(sentence)) faults.push(`${at} cannot be checked: the item it is set on already gives its warning.`);
      if (outputs(swept) && !swept.fallback) faults.push(`${at} is declared lost, and changed the output.`);
    }
  }
  if (rule === 'kept' && written === 0 && sample.changes.length > 0) faults.push(`${name} is declared kept, and no value changed the output.`);
  if (rule === 'warned' && warned === 0 && sample.changes.length > 0) faults.push(`${name} is declared warned, and no value warned.`);
  if (typeof rule === 'object' && said === 0 && sample.changes.length > 0) faults.push(`${name} is declared lost, and every value tried is excused.`);
  const unsetReference = unset ?? base;
  for (const value of sample.same ?? []) {
    const swept = run({ set: value });
    const changed = !sameOut(swept, unsetReference);
    if (changed || !deepEqual(swept.warnings, unsetReference.warnings)) {
      faults.push(`${name} = ${show(value)} means unset, and changed the ${changed ? 'output' : 'warnings'}.`);
    }
  }
  return faults;
}

/** The faults of `table`, each field's samples set alone on `base` and given to `write`. */
export function sweepCoverage<T extends object>(o: {
  base: T; table: Coverage<T>; samples: Samples<T>; write(item: T): Swept;
}): readonly string[] {
  return coverageKeys(o.table).flatMap((field) => {
    const rule = getOwn(o.table as Record<PropertyKey, FieldRule<unknown, T>>, field)!;
    const sample = getOwn(o.samples as Record<PropertyKey, Sample<unknown, T>>, field)!;
    const item = { ...o.base, ...sample.given };
    return probe({
      name: String(field),
      rule: typeof rule === 'string' ? rule : rule.inert !== undefined ? 'inert' : {
        lost: (value) => {
          const set = { ...item, [field]: value };
          if (rule.unless?.(value, set) === true) return 'unset';
          if (rule.carries?.(value, set) === true) return 'carried';
          return { sentence: typeof rule.lost === 'string' ? rule.lost : rule.lost(value) };
        },
      },
      sample: sample as Sample<unknown, object>,
      run: (value) => o.write(value === undefined ? item : { ...item, [field]: value.set }),
    });
  });
}

/** {@link sweepCoverage} for a codec that writes asynchronously: each item is written, then all of them are held to their rules. */
export async function sweepCoverageAsync<T extends object>(o: {
  base: T; table: Coverage<T>; samples: Samples<T>; write(item: T): Promise<Swept>;
}): Promise<readonly string[]> {
  const writes: Promise<Swept>[] = [];
  try {
    sweepCoverage({ ...o, write: (item) => (writes.push(o.write(item)), { out: null, warnings: [] }) });
  } catch (error) {
    // The writes already begun are settled, so a rejection among them is not left unhandled behind this error.
    void Promise.allSettled(writes);
    throw error;
  }
  const written = await Promise.all(writes);
  let next = 0;
  return sweepCoverage({ ...o, write: () => written[next++]! });
}

/** What `read` gives for `pairs` without `key`, or `undefined` where they do not set it or a file without it cannot be read. */
function readWithout(pairs: Readonly<Record<string, string>>, key: string, read: (pairs: Readonly<Record<string, string>>) => Swept): Swept | undefined {
  if (!hasOwnKey(pairs, key)) return undefined;
  const { [key]: _set, ...rest } = pairs;
  try {
    return read(rest);
  } catch {
    return undefined;
  }
}

/** A {@link Sample} of values for every key `R` names, `given` the other keys it needs beside it. */
export type KeySamples<R> = { readonly [K in keyof R]: Sample<string, Readonly<Record<string, string>>> };

/**
 * The faults of `vocabulary`: each key's samples set alone on `base` and given to `read`, and then a key it does not
 * name, which must be named in a warning. A `'read'` key may change the output or only warn, as a turn that a diagram
 * cannot draw does, and where `base` or `given` sets it already, a value is held to the file without it as well.
 * `stray` is the key and value to try for that last check, for a vocabulary whose `skip` or `unset`
 * passes over every name the sweep would make up; with none given and none of those reportable, the check is a fault.
 */
export function sweepVocabulary<R extends Readonly<Record<string, KeyRule>>>(o: {
  vocabulary: Vocabulary<R>; samples: KeySamples<R>; base?: Readonly<Record<string, string>>; read(pairs: Readonly<Record<string, string>>): Swept;
  stray?: { readonly key: string; readonly value: string };
}): readonly string[] {
  const { rules } = o.vocabulary;
  const occupied = new Set([...Object.keys(rules), ...Object.keys(o.base ?? {})]);
  const faults = (Object.keys(rules) as (keyof R & string)[]).flatMap((key) => {
    const rule: KeyRule = getOwn(rules, key)!;
    const sample = getOwn(o.samples, key)!;
    const pairs: Readonly<Record<string, string>> = { ...o.base, ...(sample.given as Readonly<Record<string, string>> | undefined) };
    for (const given of Object.keys(pairs)) occupied.add(given);
    return probe({
      name: key,
      rule: rule === 'read' ? 'read' : rule.inert !== undefined ? 'inert' : {
        lost: (value) => {
          const trial = new Map(Object.entries(pairs));
          trial.set(key, value as string);
          const warning = vocabularyWarning(o.vocabulary, key, value as string, trial, String);
          if (typeof warning === 'string') return { sentence: warning };
          const get = (neighbor: string) => trial.get(neighbor);
          const unset = o.vocabulary.unset?.(value as string) === true || rule.unless?.(value as string, get) === true;
          return !unset && rule.carries?.(value as string, get) === true ? 'carried' : 'unset';
        },
      },
      sample: sample as Sample<unknown, object>,
      run: (value) => o.read(value === undefined ? pairs : { ...pairs, [key]: value.set as string }),
      unset: rule === 'read' || sample.same?.length ? readWithout(pairs, key, o.read) : undefined,
    });
  });
  const base = new Map(Object.entries(o.base ?? {}));
  const reportable = (key: string, value: string) => vocabularyWarning(o.vocabulary, key, value, base, String) === UNKNOWN_VOCABULARY_KEY;
  let stray: { key: string; value: string } | undefined;
  if (o.stray !== undefined) {
    const { key, value } = o.stray;
    if (getOwn(rules, key) !== undefined) faults.push(`The stray key ${key} is one the vocabulary declares.`);
    else if (occupied.has(key)) faults.push(`The stray key ${key} is one the base or a sample's given sets.`);
    else if (!reportable(key, value)) faults.push(`The stray key ${key} = ${show(value)} is one the vocabulary does not report.`);
    else stray = { key, value };
  } else {
    const probeValues = ['x', '1', 'true'];
    for (const key of ['sweep_stray_key', 'sweepstraykey', 'sweep:stray:key', ...Array.from({ length: occupied.size + 1 }, (_, i) => `unknown_${i}`)]) {
      if (occupied.has(key)) continue;
      const value = probeValues.find((candidate) => reportable(key, candidate));
      if (value === undefined) continue;
      stray = { key, value };
      break;
    }
    if (stray === undefined) faults.push('The check for a key the vocabulary does not name could not run: every name it tried is skipped or unset. Pass `stray`.');
  }
  if (stray !== undefined) {
    const baseWarnings = o.read({ ...o.base }).warnings;
    if (!added(o.read({ ...o.base, [stray.key]: stray.value }).warnings, baseWarnings).some((w) => namesKey(w, stray.key))) faults.push('A key the vocabulary does not name is dropped without a word.');
  }
  return faults;
}
