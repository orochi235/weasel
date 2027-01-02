/**
 * Version negotiation for contributions: a `requires` map of semver ranges,
 * matched against the versions the running kit packages report.
 *
 * The range grammar is npm's everyday subset — `^`, `~`, `>=`, `>`, `<=`, `<`,
 * `=`, bare and partial versions (`1.7`, `1.x`, `*`), space for AND and `||`
 * for OR. Hyphen ranges are not read. A prerelease orders below its release,
 * without npm's rule that a range must opt into prereleases by naming one —
 * except at an exclusive upper bound, which also excludes that version's own
 * prereleases, so `^1.4` does not admit `2.0.0-rc.1`.
 */
import { VERSION } from '../../version';
import { getOwn } from '@weasel-js/registry';

/**
 * The versions a contribution can require, keyed by package without its
 * `@weasel-js/` scope. Only core reports its version today.
 */
export interface KitVersions {
  core: string;
}

/** A contribution's `requires`: a semver range per package it was written against. */
export type KitRequirements = { readonly [K in keyof KitVersions]?: string };

/** The running kit's versions. */
export const KIT_VERSIONS: Readonly<KitVersions> = { core: VERSION };

/** One requirement the running kit does not meet. */
export interface RequirementMismatch {
  package: string;
  range: string;
  /** The running version, or `undefined` when that package reports none. */
  running: string | undefined;
  reason: 'unsatisfied' | 'invalid-version' | 'invalid-range' | 'unknown-package';
}

type Triple = readonly [number, number, number];
interface Version { triple: Triple; pre: readonly (string | number)[] }
interface Comparator { op: '>=' | '<' | '>' | '<='; v: Version }

const UNKNOWN_VERSION = '0.0.0-unknown';
// semver's tail, for versions and ranges alike: dot-separated identifiers, none empty, and a numeric prerelease
// identifier without a leading zero.
const PRE_ID = '(?:0|[1-9]\\d*|\\d*[A-Za-z-][0-9A-Za-z-]*)';
const BUILD_ID = '[0-9A-Za-z-]+';
const TAIL = `(?:-(${PRE_ID}(?:\\.${PRE_ID})*))?(?:\\+(${BUILD_ID}(?:\\.${BUILD_ID})*))?$`;
const NUMERIC = '(?:0|[1-9]\\d*)';
const VERSION_RE = new RegExp(`^v?(${NUMERIC})\\.(${NUMERIC})\\.(${NUMERIC})${TAIL}`);
const COMPONENT = `(${NUMERIC}|[xX*])`;
const PARTIAL_RE = new RegExp(`^v?${COMPONENT}(?:\\.${COMPONENT})?(?:\\.${COMPONENT})?${TAIL}`);

function preOf(s: string | undefined): (string | number)[] {
  return s ? s.split('.').map((id) => (/^\d+$/.test(id) ? Number(id) : id)) : [];
}

function parseVersion(s: string): Version | null {
  const m = VERSION_RE.exec(s.trim());
  return m ? { triple: [Number(m[1]), Number(m[2]), Number(m[3])], pre: preOf(m[4]) } : null;
}

function compare(a: Version, b: Version): number {
  for (let i = 0; i < 3; i++) {
    const d = a.triple[i]! - b.triple[i]!;
    if (d !== 0) return d;
  }
  if (a.pre.length === 0 || b.pre.length === 0) return b.pre.length - a.pre.length;
  for (let i = 0; i < Math.max(a.pre.length, b.pre.length); i++) {
    const x = a.pre[i];
    const y = b.pre[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    if (typeof x === 'number' && typeof y === 'number') return x - y;
    if (typeof x === 'number') return -1;
    if (typeof y === 'number') return 1;
    return x < y ? -1 : 1;
  }
  return 0;
}

const v = (a: number, b: number, c: number, pre: readonly (string | number)[] = []): Version =>
  ({ triple: [a, b, c], pre });

/** One comparator token as the interval it names. `null` when unreadable. */
function parseComparator(token: string): Comparator[] | null {
  const m = /^(\^|~|>=|<=|>|<|=)?(.*)$/.exec(token)!;
  const op = m[1] ?? '';
  const p = PARTIAL_RE.exec(m[2]!);
  if (!p) return null;
  const nums: number[] = [];
  let wild = false;
  for (const part of [p[1], p[2], p[3]]) {
    if (part === undefined) break;
    // npm refuses a number after a wildcard (`1.x.7`), as it does a prerelease on a partial.
    if (/^[xX*]$/.test(part)) wild = true;
    else if (wild) return null;
    else nums.push(Number(part));
  }
  const pre = preOf(p[4]);
  if ((p[4] !== undefined || p[5] !== undefined) && nums.length < 3) return null;
  const [M = 0, mi = 0, pa = 0] = nums;
  const lower = v(M, mi, pa, pre);
  // The first version past everything the partial names: `1.7` → `1.8.0`.
  const upper = nums.length === 0 ? null
    : nums.length === 1 ? v(M + 1, 0, 0)
    : nums.length === 2 ? v(M, mi + 1, 0)
    : v(M, mi, pa + 1);

  switch (op) {
    // A wildcard names no floor, so `>=*` is `*`: `0.0.0` as a floor would turn away `0.0.0`'s prereleases.
    case '>=': return nums.length === 0 ? [] : [{ op: '>=', v: lower }];
    case '<': return nums.length === 0 ? [{ op: '<', v: v(0, 0, 0) }] : [{ op: '<', v: lower }];
    case '>': return nums.length === 3 ? [{ op: '>', v: lower }] : upper ? [{ op: '>=', v: upper }] : [{ op: '<', v: v(0, 0, 0) }];
    case '<=': return nums.length === 3 ? [{ op: '<=', v: lower }] : upper ? [{ op: '<', v: upper }] : [];
    case '~': {
      const top = nums.length <= 1 ? v(M + 1, 0, 0) : v(M, mi + 1, 0);
      return nums.length === 0 ? [] : [{ op: '>=', v: lower }, { op: '<', v: top }];
    }
    case '^': {
      const top = M > 0 || nums.length === 1 ? v(M + 1, 0, 0)
        : mi > 0 || nums.length === 2 ? v(0, mi + 1, 0)
        : v(0, 0, pa + 1);
      return nums.length === 0 ? [] : [{ op: '>=', v: lower }, { op: '<', v: top }];
    }
    default:
      if (nums.length === 3) return [{ op: '>=', v: lower }, { op: '<=', v: lower }];
      return upper ? [{ op: '>=', v: lower }, { op: '<', v: upper }] : [];
  }
}

function holds(version: Version, c: Comparator): boolean {
  const d = compare(version, c.v);
  switch (c.op) {
    case '>=': return d >= 0;
    case '>': return d > 0;
    case '<=': return d <= 0;
    case '<': return c.v.pre.length > 0 ? d < 0 : compare(v(...version.triple), c.v) < 0;
  }
}

function parseRange(range: string): Comparator[][] | null {
  const alternatives: Comparator[][] = [];
  for (const raw of range.split('||')) {
    const alt = raw.trim();
    if (alt === '') return null;
    const set: Comparator[] = [];
    for (const token of alt.replace(/(\^|~|>=|<=|>|<|=)\s+/g, '$1').split(/\s+/)) {
      const cs = parseComparator(token);
      if (!cs) return null;
      set.push(...cs);
    }
    alternatives.push(set);
  }
  return alternatives;
}

function matches(version: Version, alternatives: Comparator[][]): boolean {
  return alternatives.some((set) => set.every((c) => holds(version, c)));
}

/** Whether `version` falls in `range`. `null` when either cannot be read. */
export function satisfiesRange(version: string, range: string): boolean | null {
  const parsed = parseVersion(version);
  const alternatives = parsed && parseRange(range);
  return parsed && alternatives ? matches(parsed, alternatives) : null;
}

/**
 * Every requirement in `requires` the running kit does not meet. A package
 * whose build does not know its own version (`0.0.0-unknown`, core's source
 * bundled without its define) is skipped: nothing can be said about it.
 */
export function checkRequirements(
  requires: KitRequirements,
  running: Readonly<Partial<Record<string, string>>> = KIT_VERSIONS,
): RequirementMismatch[] {
  const out: RequirementMismatch[] = [];
  for (const [pkg, range] of Object.entries(requires)) {
    if (range === undefined) continue;
    const have = getOwn(running, pkg);
    if (have === undefined) {
      out.push({ package: pkg, range, running: undefined, reason: 'unknown-package' });
      continue;
    }
    if (have === UNKNOWN_VERSION) continue;
    const alternatives = parseRange(range);
    const version = alternatives && parseVersion(have);
    const reason = !alternatives ? 'invalid-range' : !version ? 'invalid-version'
      : matches(version, alternatives) ? undefined : 'unsatisfied';
    if (reason) out.push({ package: pkg, range, running: have, reason });
  }
  return out;
}
