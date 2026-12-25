import { describe, expect, it } from 'vitest';
import { PROJECT } from '../../scripts/lib/reference/fixture';
import { readProject } from '../../scripts/lib/reference/project';
import { isPackageReference } from './reference';

const valid = () => structuredClone(readProject(PROJECT)[0]!) as unknown as {
  modules: { doc?: unknown; symbols: Record<string, unknown>[] }[];
};

describe('isPackageReference', () => {
  it('accepts what the build writes', () => {
    expect(readProject(PROJECT).every(isPackageReference)).toBe(true);
  });

  it('refuses a module with no doc', () => {
    const json = valid();
    delete json.modules[0]!.doc;
    expect(isPackageReference(json)).toBe(false);
  });

  it('refuses a malformed symbol deep in a module', () => {
    const json = valid();
    const fn = json.modules[0]!.symbols.find((s) => s.kind === 'function') as { signatures: { params: { type: unknown }[] }[] };
    fn.signatures[0]!.params[0]!.type = 'number';
    expect(isPackageReference(json)).toBe(false);
  });

  it('refuses a symbol of a kind it does not know', () => {
    const json = valid();
    json.modules[0]!.symbols[0]!.kind = 'namespace';
    expect(isPackageReference(json)).toBe(false);
  });
});
