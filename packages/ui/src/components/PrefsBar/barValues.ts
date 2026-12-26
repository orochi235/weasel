import { getOwn, setOwn } from '@weasel-js/registry';
import { prefLeafAt, prefReader, prefValueAt, sourceResetPlan, writeResetPlan, type PrefGroup, type PrefLeafStatus, type PrefsSource, type PrefSection } from '@weasel-js/prefs';

/** The value at `path` after applying dotted overrides. */
export function valueAt(values: Readonly<Record<string, unknown>> | undefined, path: string): unknown {
  return prefValueAt(nestedValues(values), path);
}

/** What a bar over `schema` shows at `path`, as its conditions read it: what a form over the same values,
 *  nested at their paths, reads there, so a value its leaf shows at the default (`undefined`, or `null` but for a
 *  paint) reads as that default. A path no leaf of `schema` holds is read in `over`. */
export function barReader(
  schema: PrefGroup, values: Readonly<Record<string, unknown>> | undefined, over?: PrefGroup | PrefSection,
): (path: string) => unknown {
  return prefReader(schema, nestedValues(values), over);
}

function copyContainer(value: unknown): Record<string, unknown> {
  if (Array.isArray(value)) {
    const copy = new Array<unknown>(value.length) as unknown as Record<string, unknown>;
    for (const [key, item] of Object.entries(value)) setOwn(copy, key, item);
    return copy;
  }
  return value !== null && typeof value === 'object' ? { ...value } : {};
}

/** `values`, each entry nested at its dotted path: a form's value tree. A deeper entry is written over a shallower one. */
export function nestedValues(values: Readonly<Record<string, unknown>> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const path of Object.keys(values ?? {}).sort((a, b) => a.split('.').length - b.split('.').length)) {
    const segments = path.split('.');
    let at = out;
    for (const segment of segments.slice(0, -1)) {
      const step = copyContainer(getOwn(at, segment));
      setOwn(at, segment, step);
      at = step;
    }
    setOwn(at, segments.at(-1)!, getOwn(values!, path));
  }
  return out;
}

/** A source over a bar's values, keyed by whole dotted paths, that reads each one as `read` does, and holds each
 *  path as `stateAt` says the bar's conditions leave it. `readOver` reads a leaf of `over`, an alias's target, as `over`
 *  alone holds it. */
export function barSource(
  schema: PrefGroup,
  over: PrefGroup | PrefSection | undefined,
  read: (path: string) => unknown,
  onChange: ((path: string, value: unknown) => void) | undefined,
  mixed: ReadonlySet<string> | undefined,
  stateAt: (path: string) => PrefLeafStatus,
  readOver: (path: string) => unknown = read,
): PrefsSource {
  const write = (path: string, value: unknown): void => onChange?.(path, value);
  const source: PrefsSource = {
    schema,
    ...(over ? { over } : {}),
    valueAt: (path, leaf) => {
      if (mixed?.has(path)) return { value: undefined, mixed: true, each: [] };
      const value = (leaf && over && leaf === prefLeafAt(over, path) ? readOver : read)(path);
      return { value, mixed: false, each: [value] };
    },
    write,
    update: (path, fn) => write(path, fn(read(path))),
    autoAt: () => undefined,
    stateAt,
    reset: (paths) => writeResetPlan(sourceResetPlan(source, paths), write),
  };
  return source;
}
