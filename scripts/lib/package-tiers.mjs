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
import { relative } from 'node:path';

export const TIERS = ['base', 'core', 'plugin', 'other'];
export const SCOPE = '@weasel-js/';

/** The packages that declare what a canvas accepts from outside it. */
export const EXTENSION_POINTS = ['core', 'renderer'];

/**
 * The preferences engine stays usable by an app that has nothing else of weasel's, so each of its packages names
 * every sibling it brings along, directly or not. prefs-kernel's own rule, no dependency at all, is check:react-free's.
 */
export const BRINGS = {
  'prefs-schema': ['geom', 'icons', 'paint', 'prefs-kernel', 'quantity', 'registry', 'stroke'],
  prefs: ['geom', 'history', 'icons', 'paint', 'prefs-kernel', 'prefs-schema', 'quantity', 'react', 'registry', 'storage', 'stroke'],
};

/** Every publishable package by short name: its directory, declared tier and @weasel-js dependencies. */
export function readPackages(root) {
  const out = new Map();
  for (const { dir, manifest } of publishableWorkspaces(root)) {
    if (!manifest.name.startsWith(SCOPE)) continue;
    const deps = Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies })
      .filter((k) => k.startsWith(SCOPE)).map((k) => k.slice(SCOPE.length));
    out.set(manifest.name.slice(SCOPE.length), { dir, tier: manifest.weasel?.tier, deps });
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

/** Each way the declared tiers, or `BRINGS`, disagree with the graph, as a sentence naming the fix. */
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
    if (!Object.hasOwn(BRINGS, name)) continue;
    const reached = closure(name);
    for (const dep of [...reached].filter((d) => d !== name && !BRINGS[name].includes(d)).sort()) {
      problems.push(`${where} now brings along ${dep}, which the preferences engine does without. Keep it out, or ` +
        `add it to BRINGS in scripts/lib/package-tiers.mjs if every app that takes ${name} should install it.`);
    }
    for (const dep of BRINGS[name].filter((d) => !reached.has(d))) {
      problems.push(`${where} no longer brings along ${dep}; drop it from BRINGS in scripts/lib/package-tiers.mjs.`);
    }
  }
  return problems;
}
