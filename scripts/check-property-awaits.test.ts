import { describe, expect, it } from 'vitest';
import { unawaitedProperties } from './check-property-awaits';

const found = (body: string): string[] =>
  unawaitedProperties('a.pbt.test.ts', `import * as fc from 'fast-check';\n${body}`).map((o) => `${o.line} ${o.text}`);

describe('unawaitedProperties', () => {
  it('passes an assert awaited in a test, a hook, a skipped test, or a property', () => {
    expect(found(`
      it('a', async () => { await fc.assert(p); });
      it.skipIf(x)('b', async () => { await fc.assert(p); }, 5000);
      it.each([1])('c %s', async (n) => { await fc.assert(p); });
      beforeAll(async () => { await fc.sample(a); });
      it('d', () => fc.assert(p));
      it('e', async () => { await fc.assert(fc.property(a, async (v) => await fc.assert(q(v)))); });
      const first = (await fc.sample(a))[0];
    `)).toEqual([]);
  });

  it('reports an assert or a sample nothing awaits', () => {
    expect(found("it('a', () => { fc.assert(p); });")).toEqual(['2 fc.assert is not awaited']);
    expect(found("it('a', async () => { void fc.assert(p); const s = fc.sample(a); });")).toHaveLength(2);
    expect(found('const s = fc.sample(a)[0];')).toEqual(['2 fc.sample is not awaited']);
  });

  it('reports an awaited assert in a callback nothing waits for', () => {
    expect(found("it('a', async () => { xs.forEach(async (x) => { await fc.assert(p(x)); }); });"))
      .toEqual(['2 a callback of xs.forEach, which does not wait for it']);
    expect(found("describe('a', async () => { await fc.assert(p); });")).toHaveLength(1);
  });

  it('follows a helper to its callers in the file, through other helpers', () => {
    const helper = 'async function holds() { await fc.assert(p); }\n';
    expect(found(`${helper}it('a', holds, 5000); it('b', async () => { await holds(); });`)).toEqual([]);
    expect(found(`${helper}it('a', () => { holds(); });`)).toEqual(['3 holds() is not awaited']);
    expect(found(`${helper}const outer = async () => { await holds(); };\nit('a', () => { outer(); });`)).toEqual(['4 outer() is not awaited']);
    expect(found(`const draw = (a) => fc.sample(a);\nit('a', () => { draw(a).every(ok); });`)).toEqual(['3 draw() is not awaited']);
  });

  it('passes a test body another function makes', () => {
    expect(found("const body = (box) => async () => { await fc.assert(p(box)); };\nit('a', body(1), 5000);")).toEqual([]);
  });

  it('reports an exported helper, and an import it cannot read by name', () => {
    expect(found('export async function holds() { await fc.assert(p); }')).toEqual(['2 holds is exported, so its callers cannot be checked']);
    expect(unawaitedProperties('a.ts', "import { assert } from 'fast-check';")).toHaveLength(1);
    expect(unawaitedProperties('a.ts', "import type { Arbitrary } from 'fast-check';")).toEqual([]);
  });
});
