/**
 * Which repo files each test file depends on, traced by imported name: `import { hasStroke } from
 * '@weasel-js/core'` depends on the barrels it passes through, the module defining `hasStroke` and that
 * module's own imports, traced the same way, never on the rest of the barrel. A namespace import, a bare
 * `import '…'`, `export * as ns`, a literal `import()` and anything not read statically keep the module
 * whole: it, its imports and everything it re-exports. Workspace specifiers resolve to source through
 * `scripts/vite-aliases.ts`, as they do for vitest; an external package resolves to nothing, since the
 * lockfile stands for it in a fingerprint (`scripts/lib/test-fingerprint.mjs`).
 *
 * `mode: 'module'` follows every import whole, which is what vitest's `related` reached before
 * (2026-11-27); `scripts/bench-test-select.mjs` measures the two against each other.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, matchesGlob, normalize, relative } from 'node:path';
import { weaselAliases } from '../vite-aliases.ts';
import { LINKS_VERSION, moduleLinks } from './module-links.mjs';

const SOURCE = /\.(ts|tsx|mts|cts|js|mjs|cjs|jsx)$/;
const EXTS = ['.ts', '.tsx', '.mts', '.js', '.mjs', '.jsx', '.cts', '.cjs'];
const JS_TO_TS = { '.js': ['.ts', '.tsx'], '.mjs': ['.mts'], '.jsx': ['.tsx'] };
const WHOLE = '*';
const BODY = '#';

/** Every regular file of `commit`, as path → blob id, from `git ls-tree` in `root`. */
export const treeFiles = (root, commit = 'HEAD') => {
  const out = execFileSync('git', ['ls-tree', '-r', '-z', '--full-tree', commit], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  const files = new Map();
  for (const entry of out.split('\0')) {
    const m = /^(\d+) blob ([0-9a-f]+)\t(.+)$/s.exec(entry);
    if (m && m[1] !== '120000') files.set(m[3], m[2]);
  }
  return files;
};

/** A specifier resolver over the tree's file list: a repo path, or null for an external or missing module. */
export const resolverFor = (root, files) => {
  const aliases = weaselAliases(root);
  const fileAt = (path) => {
    if (files.has(path)) return path;
    for (const ext of EXTS) if (files.has(path + ext)) return path + ext;
    for (const ext of EXTS) if (files.has(`${path}/index${ext}`)) return `${path}/index${ext}`;
    const ext = /\.[mc]?jsx?$/.exec(path)?.[0];
    for (const to of JS_TO_TS[ext] ?? []) if (files.has(path.slice(0, -ext.length) + to)) return path.slice(0, -ext.length) + to;
    return null;
  };
  const memo = new Map();
  return (spec, importer) => {
    const bare = spec.replace(/[?#].*$/, '');
    const key = bare.startsWith('.') ? `${dirname(importer)}\0${bare}` : bare;
    if (memo.has(key)) return memo.get(key);
    let found = null;
    if (bare.startsWith('.')) found = fileAt(normalize(join(dirname(importer), bare)));
    else {
      const alias = aliases.find((a) => (typeof a.find === 'string' ? bare === a.find || bare.startsWith(`${a.find}/`) : a.find.test(bare)));
      if (alias) {
        const target = typeof alias.find === 'string' ? alias.replacement + bare.slice(alias.find.length) : bare.replace(alias.find, alias.replacement);
        found = fileAt(relative(root, target));
      }
    }
    memo.set(key, found);
    return found;
  };
};

const linksCacheAt = (dir) => join(dir, `links-v${LINKS_VERSION}.json`);

/**
 * Each source file's links by blob id, parsed on a miss. `save()` writes back only the current tree's
 * entries, which bounds the cache to one tree.
 */
export const linksTable = (files, { read, cacheDir }) => {
  let cached = {};
  if (cacheDir && existsSync(linksCacheAt(cacheDir))) {
    try {
      cached = JSON.parse(readFileSync(linksCacheAt(cacheDir), 'utf8'));
    } catch {
      cached = {};
    }
  }
  const used = {};
  const stats = { parsed: 0, cached: 0, unparsable: [] };
  const of = (path) => {
    if (!SOURCE.test(path) || path.endsWith('.d.ts')) return null;
    const blob = files.get(path);
    if (!blob) return null;
    if (used[blob] !== undefined) return used[blob];
    if (cached[blob] !== undefined) {
      stats.cached++;
      return (used[blob] = cached[blob]);
    }
    stats.parsed++;
    const source = read(path);
    try {
      used[blob] = moduleLinks(source, path);
    } catch {
      stats.unparsable.push(path);
      used[blob] = { imports: [], exports: {}, stars: [], globs: [], opaque: true };
    }
    return used[blob];
  };
  const save = () => {
    if (!cacheDir) return;
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(linksCacheAt(cacheDir), JSON.stringify(used));
  };
  return { of, save, stats };
};

/**
 * Reads a file of the tree by its blob id, from git's objects rather than a checkout: on the first
 * call, every source path in `files` comes in one `git cat-file --batch`.
 */
export const blobReader = (root, files) => {
  let held;
  const fetch = (paths) => {
    const ids = [...new Set(paths.map((p) => files.get(p)).filter(Boolean))];
    const out = execFileSync('git', ['cat-file', '--batch'], { cwd: root, input: ids.join('\n') + '\n', maxBuffer: 1 << 30 });
    const byId = new Map();
    let at = 0;
    while (at < out.length) {
      const eol = out.indexOf(10, at);
      const [id, , size] = out.subarray(at, eol).toString().split(' ');
      byId.set(id, out.subarray(eol + 1, eol + 1 + Number(size)).toString('utf8'));
      at = eol + 1 + Number(size) + 1;
    }
    return byId;
  };
  return (path) => {
    held ??= fetch([...files.keys()].filter((p) => SOURCE.test(p)));
    const id = files.get(path);
    if (!held.has(id)) for (const [k, v] of fetch([path])) held.set(k, v);
    return held.get(id);
  };
};

const globMatches = (files, importer, pattern) => {
  const neg = pattern.startsWith('!');
  const pat = neg ? pattern.slice(1) : pattern;
  const full = pat.startsWith('/') ? pat.slice(1) : normalize(join(dirname(importer), pat));
  const prefix = full.slice(0, full.search(/[*?{[]/) >>> 0).replace(/[^/]*$/, '');
  const out = [];
  for (const path of files.keys()) if (path.startsWith(prefix) && matchesGlob(path, full)) out.push(path);
  return { neg, out };
};

/**
 * The dependency graph over (file, name) nodes, built as it is walked. A node's file is a dependency of
 * whatever reaches it; `#` is a module's body (its imports), `*` the whole module.
 */
export const depGraph = ({ files, resolve, links, mode = 'name' }) => {
  const byName = mode === 'name';
  const edges = new Map();
  const provided = new Map();
  const provides = (file, name, seen = new Set()) => {
    const key = `${file}|${name}`;
    if (provided.has(key)) return provided.get(key);
    if (seen.has(file)) return false;
    seen.add(file);
    const l = links.of(file);
    const yes = Boolean(l) && (name in l.exports || (name !== 'default' && l.stars.some((s) => {
      const t = resolve(s, file);
      return t !== null && provides(t, name, seen);
    })));
    provided.set(key, yes);
    return yes;
  };
  const node = (file, name) => `${file}|${name}`;
  const compute = (file, name) => {
    const l = links.of(file);
    if (!l) return [];
    const out = [];
    const to = (spec, n) => {
      const t = resolve(spec, file);
      if (t !== null) out.push(node(t, byName ? n : WHOLE));
    };
    if (name === BODY) {
      for (const [spec, names] of l.imports) for (const n of names === WHOLE ? [WHOLE] : names) to(spec, n);
      for (const pattern of l.globs) {
        const { neg, out: hits } = globMatches(files, file, pattern);
        if (!neg) for (const hit of hits) out.push(node(hit, WHOLE));
      }
      if (l.opaque) out.push(node(file, WHOLE));
      return out;
    }
    if (name === WHOLE || !byName) {
      out.push(node(file, BODY));
      for (const [spec, n] of Object.values(l.exports).filter(Boolean)) to(spec, n);
      for (const spec of l.stars) to(spec, WHOLE);
      return out;
    }
    if (name in l.exports) {
      const via = l.exports[name];
      if (via === null) out.push(node(file, BODY));
      else to(via[0], via[1]);
      return out;
    }
    const star = l.stars.find((s) => {
      const t = resolve(s, file);
      return t !== null && provides(t, name);
    });
    if (star !== undefined) to(star, name);
    else out.push(node(file, WHOLE));
    return out;
  };
  // Nodes by number from here on: a walk per test over string keys cost seconds for a few hundred tests.
  const ids = new Map();
  const keys = [];
  const fileIds = new Map();
  const fileOfNode = [];
  const paths = [];
  const adj = [];
  const idOf = (key) => {
    let id = ids.get(key);
    if (id === undefined) {
      id = keys.length;
      ids.set(key, id);
      keys.push(key);
      const file = key.slice(0, key.lastIndexOf('|'));
      if (!fileIds.has(file)) {
        fileIds.set(file, paths.length);
        paths.push(file);
      }
      fileOfNode.push(fileIds.get(file));
    }
    return id;
  };
  const edgesOf = (id) => {
    if (adj[id] === undefined) {
      const key = keys[id];
      const at = key.lastIndexOf('|');
      adj[id] = compute(key.slice(0, at), key.slice(at + 1)).map(idOf);
    }
    return adj[id];
  };
  let mark = new Uint32Array(1024);
  let epoch = 0;
  const visit = (id) => {
    if (id >= mark.length) {
      const grown = new Uint32Array(Math.max(mark.length * 2, id + 1));
      grown.set(mark);
      mark = grown;
    }
    if (mark[id] === epoch) return false;
    mark[id] = epoch;
    return true;
  };
  /** Every file `test` depends on, itself included; under `whole`, with everything it re-exports, as an entry is loaded. */
  const depsOf = (test, { whole = false } = {}) => {
    epoch++;
    const start = idOf(node(test, whole ? WHOLE : BODY));
    visit(start);
    const stack = [start];
    const fileSeen = new Set([fileOfNode[start]]);
    while (stack.length > 0) {
      for (const next of edgesOf(stack.pop())) {
        if (!visit(next)) continue;
        fileSeen.add(fileOfNode[next]);
        stack.push(next);
      }
    }
    return new Set([...fileSeen].map((f) => paths[f]));
  };
  /**
   * The tests in `tests` whose dependencies hold a path in `seeds`: one walk of the graph from every
   * test, then one walk back from the seeds, rather than a walk per test.
   */
  const testsReaching = (tests, seeds) => {
    epoch++;
    const back = [];
    const roots = tests.map((t) => idOf(node(t, BODY)));
    const stack = roots.filter(visit);
    const seen = [...stack];
    while (stack.length > 0) {
      const from = stack.pop();
      for (const next of edgesOf(from)) {
        (back[next] ??= []).push(from);
        if (visit(next)) {
          seen.push(next);
          stack.push(next);
        }
      }
    }
    epoch++;
    const walk = seen.filter((id) => seeds.has(paths[fileOfNode[id]]) && visit(id));
    while (walk.length > 0) for (const prev of back[walk.pop()] ?? []) if (visit(prev)) walk.push(prev);
    const hit = (id) => mark[id] === epoch;
    return tests.filter((t, i) => seeds.has(t) || hit(roots[i]));
  };
  return { depsOf, testsReaching };
};
