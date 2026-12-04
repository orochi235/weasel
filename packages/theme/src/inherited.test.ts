import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const here = dirname(fileURLToPath(import.meta.url));
const tokens = readFileSync(resolve(here, 'generated/tokens.css'), 'utf8');
const inherited = readFileSync(resolve(here, 'inherited.module.css'), 'utf8');

/** Every token whose value, in any block, reads an accent token or one that does, transitively. */
function accentDerived(): Set<string> {
  const reads = new Map<string, Set<string>>();
  for (const [, name, value] of tokens.matchAll(/(--wzl-[\w-]+):\s*([^;]+);/g)) {
    const set = reads.get(name!) ?? new Set();
    for (const [, read] of value!.matchAll(/var\(\s*(--wzl-[\w-]+)/g)) set.add(read!);
    reads.set(name!, set);
  }
  const derived = new Set([...reads.keys()].filter((name) => /^--wzl-accent(-|$)/.test(name)));
  for (let grew = true; grew; ) {
    grew = false;
    for (const [name, set] of reads) {
      if (derived.has(name) || ![...set].some((read) => derived.has(read))) continue;
      derived.add(name);
      grew = true;
    }
  }
  return derived;
}

describe('.inherited', () => {
  it('restates every token derived from the accent, since each resolves where it is declared', () => {
    const declared = new Set([...inherited.matchAll(/(--wzl-[\w-]+):/g)].map((m) => m[1]));
    const missing = [...accentDerived()].filter((name) => !declared.has(name));
    expect(missing).toEqual([]);
  });
});
