import { getOwn, hasOwnKey, setOwn } from '@weasel-js/registry';
import { refTarget } from '../model/dtcg/resolve.ts';
import type { RawToken, TokenValue } from '../model/dtcg/types.ts';
import type { Issue, Provenance } from './types.ts';
import { cycleOf, ThemeReferenceError } from './referenceError.ts';

/** The type of a token nothing has typed yet. */
export const UNTYPED = 'unknown';

const refName = (value: TokenValue): string | undefined => refTarget(value) ?? undefined;

/** Throws on a cycle, and on a reference to a missing name unless producing that name failed at this selection, which was reported then. */
export function checkReferences(tokens: Readonly<Record<string, RawToken>>, failed: ReadonlySet<string>): void {
  const done = new Set<string>();
  for (const start of Object.keys(tokens)) {
    const trail: string[] = [];
    let name: string | undefined = start;
    while (name !== undefined && !done.has(name)) {
      if (trail.includes(name)) {
        throw new ThemeReferenceError(`Reference cycle at token "${name}" (${[...trail, name].join(' → ')})`, {
          kind: 'cycle',
          scope: 'token',
          members: cycleOf(trail, name),
        });
      }
      trail.push(name);
      const target = refName(getOwn(tokens, name)!.value);
      if (target !== undefined && !hasOwnKey(tokens, target)) {
        if (!failed.has(target)) {
          throw new ThemeReferenceError(`Token "${name}" references "${target}", which is not defined`, {
            kind: 'dangling',
            scope: 'token',
            members: [name],
            target,
          });
        }
        name = undefined;
      } else {
        name = target;
      }
    }
    for (const n of trail) done.add(n);
  }
}

/**
 * Types every untyped token from what its reference chain reaches. An untyped pin takes the type of the token it
 * replaces, as its documentation promises, which is also written into `generated`; only when that gives none does the
 * pin's own reference type it. Every type is worked out from the declared ones before any is written, so the answer
 * does not depend on the order tokens were typed in. Runs after `checkReferences`, so a reference chain ends, though
 * one through `generated` can come back around, which `seen` stops.
 */
export function inferTypes(tokens: Record<string, RawToken>, provenance: Record<string, Provenance>, failed: ReadonlySet<string>, issues: Issue[]): void {
  /** A walk's answer, and whether it came back around to a name it passed; only one that did not is the same from any start. */
  interface Walk {
    readonly type: string;
    readonly cut: boolean;
  }
  const settled = new Map<string, string>();
  const walkValue = (t: RawToken, seen: ReadonlySet<string>): Walk => {
    if (t.type !== UNTYPED) return { type: t.type, cut: false };
    const next = refName(t.value);
    return next === undefined ? { type: UNTYPED, cut: false } : walk(next, seen);
  };
  /** The type a reference to `name` takes; UNTYPED when nothing it reaches says. */
  const walk = (name: string, seen: ReadonlySet<string>): Walk => {
    const token = getOwn(tokens, name);
    if (token === undefined) return { type: UNTYPED, cut: false };
    if (token.type !== UNTYPED) return { type: token.type, cut: false };
    const known = settled.get(name);
    if (known !== undefined) return { type: known, cut: false };
    if (seen.has(name)) return { type: UNTYPED, cut: true };
    const on = new Set([...seen, name]);
    const generated = getOwn(provenance, name)?.generated;
    const replaced = generated === undefined ? { type: UNTYPED, cut: false } : walkValue(generated, on);
    let out = replaced;
    if (replaced.type === UNTYPED) {
      const next = refName(token.value);
      const own = next === undefined ? { type: UNTYPED, cut: false } : walk(next, on);
      out = { type: own.type, cut: replaced.cut || own.cut };
    }
    if (!out.cut) settled.set(name, out.type);
    return out;
  };
  const typeOf = (name: string, seen: ReadonlySet<string>) => walk(name, seen).type;
  const typeOfValue = (t: RawToken, seen: ReadonlySet<string>) => walkValue(t, seen).type;

  const typed = Object.keys(tokens).map((name) => [name, typeOf(name, new Set())] as const);
  const generatedTypes = Object.keys(tokens).map((name) => {
    const generated = getOwn(provenance, name)?.generated;
    return [name, generated === undefined ? UNTYPED : typeOfValue(generated, new Set([name]))] as const;
  });
  for (const [name, type] of typed) {
    const token = getOwn(tokens, name)!;
    if (type !== UNTYPED && token.type === UNTYPED) setOwn(tokens, name, { ...token, type });
  }
  for (const [name, type] of generatedTypes) {
    const p = getOwn(provenance, name)!;
    if (type !== UNTYPED && p.generated?.type === UNTYPED) setOwn(provenance, name, { ...p, generated: { ...p.generated, type } });
  }
  for (const [name, token] of Object.entries(tokens)) {
    // A reference is typed by what it reaches, reported there; a name whose production failed was reported then.
    if (token.type !== UNTYPED || refName(token.value) !== undefined || failed.has(name)) continue;
    const { layer, pinned } = getOwn(provenance, name)!;
    if (pinned || (layer !== 'semantics' && layer !== 'components')) issues.push({ kind: 'untyped-pin', token: name });
    else issues.push({ kind: 'untyped', token: name, layer });
  }
}
