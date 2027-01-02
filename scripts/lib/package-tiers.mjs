/**
 * Each @weasel-js package's tier, from `weasel.tier` in its manifest, held to the dependency graph.
 *
 * - `core` is @weasel-js/core alone.
 * - `base` is a package core depends on, directly or not. The graph decides it; the manifest repeats
 *   it so that core taking on a new dependency is a change someone sees.
 * - `plugin` is high-level functionality a canvas takes in through its extension points: layers,
 *   tools, actions and deps from core, effects and draw commands from the renderer. So it reaches a
 *   package in `EXTENSION_POINTS`; a package that does is not thereby a plugin.
 * - `other` is the rest: hosts, apps, file formats, tooling. One that doesn't reach core at all is
 *   drawn as standalone, which is a fact about the graph and not declared.
 */
import { publishableWorkspaces, repoRoot } from './workspaces.mjs';
import { basename, dirname, relative } from 'node:path';

export const TIERS = ['base', 'core', 'plugin', 'other'];
export const SCOPE = '@weasel-js/';

/** The packages that declare what a canvas accepts from outside it. */
export const EXTENSION_POINTS = ['core', 'renderer'];

/**
 * Each family, a directory in `packages/` holding packages rather than being one, and what each of its packages may
 * depend on among the siblings, the family's own included.
 *
 * A package that stands without core names every sibling it brings along, directly or not: the preferences engine stays
 * usable by an app that has nothing else of weasel's. One that reaches core names only what its manifest does, since
 * core and the UI packages bring most of the rest. prefs-kernel's external dependencies, also none, are
 * check:react-free's.
 */
export const FAMILIES = {
  diagram: {
    diagram: [
      'animator', 'audio', 'clock', 'core', 'cursor', 'editing', 'font', 'geom', 'gestures', 'history', 'icons', 'paint', 'prefs-kernel',
      'prefs-schema', 'quantity', 'react', 'registry', 'renderer', 'routing', 'simulation', 'text', 'text-tools', 'ui-input',
    ],
    'diagram-elk': ['diagram', 'geom'],
    'diagram-formats': ['core', 'diagram', 'export', 'geom', 'paint', 'pdf', 'plot', 'registry', 'svg'],
  },
  prefs: {
    prefs: ['geom', 'history', 'icons', 'paint', 'prefs-kernel', 'prefs-schema', 'quantity', 'react', 'registry', 'storage', 'stroke'],
    'prefs-editor': [
      'core', 'geom', 'gestures', 'icons', 'prefs', 'prefs-kernel', 'quantity', 'react', 'registry', 'routing', 'ui', 'ui-canvas', 'ui-input',
    ],
    'prefs-kernel': [],
    'prefs-schema': ['geom', 'icons', 'paint', 'prefs-kernel', 'quantity', 'registry', 'stroke'],
  },
};

/** The family `dir` is in, the directory between it and `packages/`; undefined for a package in none. */
const familyOf = (dir) => {
  const parent = dirname(dir);
  return basename(parent) === 'packages' ? undefined : basename(parent);
};

/** Every publishable package by short name: its directory, family, declared tier and @weasel-js dependencies. */
export function readPackages(root) {
  const out = new Map();
  for (const { dir, manifest } of publishableWorkspaces(root)) {
    if (!manifest.name.startsWith(SCOPE)) continue;
    const deps = Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies })
      .filter((k) => k.startsWith(SCOPE)).map((k) => k.slice(SCOPE.length));
    out.set(manifest.name.slice(SCOPE.length), { dir, family: familyOf(dir), tier: manifest.weasel?.tier, deps });
  }
  return out;
}

/** What `name` depends on, directly or not. */
export function closureOf(packages) {
  const memo = new Map();
  return (name) => {
    if (memo.has(name)) return memo.get(name);
    const seen = new Set(), stack = [...(packages.get(name)?.deps ?? [])];
    while (stack.length) {
      const x = stack.pop();
      if (!seen.has(x)) { seen.add(x); stack.push(...(packages.get(x)?.deps ?? [])); }
    }
    memo.set(name, seen);
    return seen;
  };
}

/** Each way the declared tiers disagree with the graph, as a sentence naming the fix. */
export function tierProblems(packages) {
  const closure = closureOf(packages);
  const base = closure('core');
  const problems = [];
  for (const [name, { dir, tier }] of packages) {
    const where = `${dir ? relative(repoRoot, dir) : `packages/${name}`}/package.json`;
    if (!TIERS.includes(tier)) {
      problems.push(`${where} has ${tier === undefined ? 'no "weasel.tier"' : `"weasel.tier": "${tier}"`}; ` +
        `set it to one of ${TIERS.join(', ')}.`);
    } else if ((tier === 'core') !== (name === 'core')) {
      problems.push(`${where} says "${tier}", but only @weasel-js/core is "core".`);
    } else if (tier === 'base' && !base.has(name)) {
      problems.push(`${where} says "base", but core no longer depends on it; it is "plugin" or "other".`);
    } else if (base.has(name) && tier !== 'base') {
      problems.push(`${where} says "${tier}", but core depends on it, which makes it "base".`);
    } else if (tier === 'plugin' && !EXTENSION_POINTS.some((p) => closure(name).has(p))) {
      problems.push(`${where} says "plugin", but it reaches none of ${EXTENSION_POINTS.join(', ')}, ` +
        'so it has no canvas extension point to plug into.');
    }
  }
  return problems;
}

/** Each way `families` disagrees with the graph or with where the packages are, as a sentence naming the fix. */
export function familyProblems(packages, families = FAMILIES) {
  const closure = closureOf(packages);
  const problems = [];
  const at = 'FAMILIES in scripts/lib/package-tiers.mjs';
  for (const [name, { family }] of packages) {
    if (family !== undefined && !Object.hasOwn(families[family] ?? {}, name)) {
      problems.push(`${name} is in packages/${family}/ and has no entry there in ${at}; list what it may depend on.`);
    }
  }
  for (const [family, members] of Object.entries(families)) {
    for (const [name, allowed] of Object.entries(members)) {
      const found = packages.get(name);
      if (found?.family !== family) {
        problems.push(`${at} lists ${name} under ${family}, and packages/${family}/${name} is not a published package; drop it.`);
        continue;
      }
      const reached = closure(name);
      const needs = reached.has('core') ? new Set(found.deps) : reached;
      for (const dep of [...needs].filter((d) => d !== name && !allowed.includes(d)).sort()) {
        problems.push(`${name} now brings along ${dep}, which it does without in ${at}. Keep it out, or add it there ` +
          `if every app that takes ${name} should install it.`);
      }
      for (const dep of allowed.filter((d) => !needs.has(d))) {
        problems.push(`${name} no longer brings along ${dep}; drop it from ${at}.`);
      }
    }
  }
  return problems;
}
