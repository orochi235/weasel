import { describe, expect, it } from 'vitest';
import type { PrefGroup, PrefSection } from './groups';
import { prefJudge, prefReader } from './judge';
import { prefChainOf, prefEnumParents, type PrefChainOf, type PrefParentOf } from './lineage';
import type { PrefEnum, PrefLeaf } from './schema';
import {
  PREF_ELSE, PREF_NO_MEMBER, prefScopeMember, prefScopeOptionValue, prefScopeSupplier, prefScopeValue, weighScope, writeDeclared,
  type PrefOverrides, type PrefOverridesLookup, type PrefScope,
} from './scope';

const byLastDot: PrefParentOf = (option) => (option.includes('.') ? option.slice(0, option.lastIndexOf('.')) : undefined);
const chainOf: PrefChainOf = prefChainOf(() => byLastDot);
const closed = (overrides: PrefOverrides): PrefOverridesLookup => () => overrides;
const scope: PrefScope = { $by: 'where', $in: { ui: 2, 'ui.Slider': 4 }, $else: 3 };

const read = (from: unknown, option: string, overridesOf?: PrefOverridesLookup) => prefScopeValue(from, { where: option }, -1, overridesOf, chainOf);
const write = (to: unknown, option: string, next: unknown, overridesOf?: PrefOverridesLookup) =>
  writeDeclared(to, ['where'], { where: option }, {}, next, -1, overridesOf, true, chainOf);

/** A chain over one selector, and what it warned. */
function warned(parentOf: PrefParentOf): { chain: (option: string) => readonly string[]; warnings: string[] } {
  const warnings: string[] = [];
  const chains = prefChainOf(() => parentOf, (text) => warnings.push(text));
  return { chain: (option) => chains('where', option), warnings };
}

describe('reading up the chain', () => {
  it('reads the nearest value up the chain', () => {
    for (const [option, value] of [['ui.Slider', 4], ['ui.Badge', 2], ['ui.Badge.dot', 2], ['core', 3], [PREF_ELSE, 3]] as const) {
      expect(read(scope, option), option).toBe(value);
      expect(prefScopeOptionValue(scope, option, -1, undefined, chainOf), option).toBe(value);
    }
  });

  it('reads only the option and the shared value without a chain', () => {
    expect(prefScopeMember(scope, 'ui.Badge')).toBe(3);
    expect(prefScopeMember(scope, PREF_ELSE)).toBe(3);
  });

  it('a nearer proposed value beats a farther stored one', () => {
    const list = closed({ ui: 0, 'ui.Slider': 9 });
    const stored = { $by: 'where', $in: { ui: 2 }, $else: 3 };
    expect(read(stored, 'ui.Slider', list)).toBe(9);
    expect(prefScopeSupplier(stored, 'ui.Slider', list, chainOf)).toEqual({ option: 'ui.Slider', proposed: true, value: 9 });
  });

  it('skips an id a closed list leaves out', () => {
    expect(read(scope, 'ui.Slider', closed(['ui']))).toBe(2);
  });

  it('names the option that supplied the value', () => {
    expect(prefScopeSupplier(scope, 'ui.Badge.dot', undefined, chainOf)).toEqual({ option: 'ui', proposed: false, value: 2 });
    expect(prefScopeSupplier(scope, 'ui.Badge.dot')).toEqual({ option: PREF_ELSE, proposed: false, value: 3 });
    expect(prefScopeSupplier(scope, undefined, undefined, chainOf)).toEqual({ option: PREF_ELSE, proposed: false, value: 3 });
    expect(prefScopeSupplier({ $by: 'where', $in: {} }, 'ui', undefined, chainOf)).toEqual({ option: PREF_ELSE, proposed: false, value: PREF_NO_MEMBER });
  });

  it('walks each nested selector separately', () => {
    const nested = { $by: 'where', $in: { ui: { $by: 'size', $in: { s: 5 }, $else: 6 } }, $else: 3 };
    const at = (size: string) => prefScopeValue(nested, { where: 'ui.Badge', size }, -1, undefined, chainOf);
    expect(at('s.tiny')).toBe(5);
    expect(at('m')).toBe(6);
  });

  it('weighs each option through its own chain', () => {
    const weights = { where: { 'ui.Badge': 1, core: 1 } };
    expect(weighScope(scope, weights, -1, undefined, undefined, chainOf).map(({ value }) => value)).toEqual([2, 3]);
  });
});

describe('writing', () => {
  it('writes an unlisted option to its nearest listed ancestor', () => {
    const list = closed(['ui']);
    expect(write(scope, 'ui.Slider', 7, list)).toEqual({ ...scope, $in: { ui: 7, 'ui.Slider': 4 } });
    expect(write(scope, 'core.view', 7, list)).toEqual({ ...scope, $else: 7 });
  });

  it('writes a listed or open option its own value, whatever its ancestors hold', () => {
    expect(write(scope, 'ui.Badge', 2)).toEqual({ ...scope, $in: { ...scope.$in, 'ui.Badge': 2 } });
  });

  it('writes the shared value at PREF_ELSE, with a chain or without', () => {
    expect(write(scope, PREF_ELSE, 7)).toEqual({ ...scope, $else: 7 });
    expect(writeDeclared(scope, ['where'], { where: PREF_ELSE }, {}, 7, -1)).toEqual({ ...scope, $else: 7 });
  });

  it('takes a value split by an undeclared selector as what it reads up the chain', () => {
    expect(writeDeclared(scope, ['size'], { size: 's' }, { where: 'ui.Badge' }, 7, -1, undefined, true, chainOf))
      .toEqual({ $by: 'size', $in: { s: 7 }, $else: 2 });
  });

  it('constructor and __proto__ are ordinary ids', () => {
    for (const option of ['constructor', '__proto__']) {
      const next = write(scope, option, 8);
      expect(read(next, option), option).toBe(8);
      expect(read(next, `${option}.inner`), option).toBe(8);
      expect(read(next, 'core'), option).toBe(3);
      expect(read(scope, option), option).toBe(3);
    }
  });
});

describe('prefChainOf', () => {
  it('is the option, then each ancestor, and empty for the shared value', () => {
    expect(chainOf('where', 'ui.Badge.dot')).toEqual(['ui.Badge.dot', 'ui.Badge', 'ui']);
    expect(chainOf('where', PREF_ELSE)).toEqual([]);
    expect(prefChainOf(() => undefined)('where', 'ui.Badge')).toEqual(['ui.Badge']);
  });

  it('a cycle stops at the first repeat and warns once', () => {
    const { chain, warnings } = warned((option) => new Map([['a', 'b'], ['b', 'a'], ['into', 'a']]).get(option));
    expect(chain('a')).toEqual(['a', 'b']);
    expect(chain('a')).toEqual(['a', 'b']);
    expect(chain('b')).toEqual(['b', 'a']);
    expect(chain('into')).toEqual(['into', 'a', 'b']);
    expect(warnings).toHaveLength(1);
  });

  it('a parentOf that throws gives no parent and warns once', () => {
    const { chain, warnings } = warned((option) => {
      if (option === 'bad') throw new Error('no such option');
      return 'bad';
    });
    expect(chain('bad')).toEqual(['bad']);
    expect(chain('fine')).toEqual(['fine', 'bad']);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('no such option');
  });

  it('a parentOf that throws what has no text gives no parent, and still warns', () => {
    const { chain, warnings } = warned(() => {
      throw Object.create(null);
    });
    expect(chain('a')).toEqual(['a']);
    expect(warnings).toHaveLength(1);
  });

  it('reads what was thrown only for a warning it sends', () => {
    let texts = 0;
    const parentOf = () => {
      throw { toString: () => `text ${++texts}` };
    };
    const quiet = prefChainOf(() => parentOf);
    quiet('where', 'a');
    expect(texts).toBe(0);
    const { chain } = warned(parentOf);
    chain('a');
    chain('a');
    expect(texts).toBe(1);
  });

  it('an id that is its own parent has none', () => {
    const { chain, warnings } = warned((option) => option);
    expect(chain('a')).toEqual(['a']);
    expect(chain('a')).toEqual(['a']);
    expect(warnings).toHaveLength(1);
    chain('b');
    expect(warnings).toHaveLength(2);
  });

  it('never warns of an option again, whatever goes wrong with it later', () => {
    let fail = false;
    const { chain, warnings } = warned((option) => {
      if (fail) throw new Error('gone');
      return option;
    });
    chain('a');
    fail = true;
    expect(chain('a')).toEqual(['a']);
    expect(warnings).toHaveLength(1);
  });

  it('a parent that is the shared value ends the chain', () => {
    const { chain, warnings } = warned(() => PREF_ELSE);
    expect(chain('a')).toEqual(['a']);
    expect(warnings).toEqual([]);
  });
});

const theme: PrefEnum = {
  kind: 'enum', name: 'Theme', description: '', default: 'light',
  options: [{ value: 'light', label: 'Light' }, { value: 'dim', label: 'Dim', parent: 'darks' }, { value: 'dark', label: 'Dark', parent: 'darks' }],
  groups: [{ value: 'darks', label: 'Dark' }],
};

describe('prefEnumParents', () => {
  it("an enum's options and groups name parents", () => {
    const parentOf = prefEnumParents({ ...theme, groups: [{ value: 'darks', label: 'Dark', parent: 'all' }, { value: 'all', label: 'All' }] })!;
    expect(prefEnumParents(theme)!('dim')).toBe('darks');
    expect(parentOf('darks')).toBe('all');
    expect(parentOf('light')).toBeUndefined();
    expect(parentOf('constructor')).toBeUndefined();
  });

  it('is undefined where the enum declares none', () => {
    expect(prefEnumParents({ ...theme, options: [{ value: 'light', label: 'Light' }] })).toBeUndefined();
  });

  it('ignores a parent that is neither an option nor a group', () => {
    expect(prefEnumParents({ ...theme, groups: [] })!('dim')).toBeUndefined();
  });

  it('is undefined for an enum that lacks its options, as one declared as data can', () => {
    const { options: _options, ...bare } = theme;
    expect(prefEnumParents(bare as PrefEnum)).toBeUndefined();
    expect(prefEnumParents({ ...theme, options: 'dim' } as unknown as PrefEnum)).toBeUndefined();
  });

  it('leaves out malformed groups and options', () => {
    const parentsWith = (fields: object) => prefEnumParents({ ...theme, ...fields } as unknown as PrefEnum)!;
    expect(parentsWith({ groups: { darks: 'Dark' } })('dim')).toBeUndefined();
    expect(parentsWith({ groups: [null, 'darks', { label: 'Unnamed' }, { value: 'darks', label: 'Dark', parent: 4 }] })('dim')).toBe('darks');
    expect(parentsWith({ groups: [null, { value: 'darks', label: 'Dark', parent: 4 }] })('darks')).toBeUndefined();
    expect(parentsWith({ options: [null, ...theme.options] })('dark')).toBe('darks');
  });

  it('takes an option over a group of its name', () => {
    const clash = [{ value: 'darks', label: 'Dark' }, { value: 'light', label: 'Light', parent: 'darks' }];
    expect(prefEnumParents({ ...theme, groups: clash })!('light')).toBeUndefined();
  });
});

describe('a condition over a scope split by an enum with groups', () => {
  const glow = { kind: 'number', name: 'Glow', description: '', default: 0, scopes: [{ selector: 'theme' }] } as const;
  const stored = { $by: 'theme', $in: { darks: 5 }, $else: 1 };
  const isFive = { path: 'glow', is: 5 };

  it("a condition reads a stored scope through an enum's groups", () => {
    const schema: PrefGroup = { name: 'Look', children: { theme, glow } };
    const holds = (option: string) => prefJudge(schema, prefReader(schema, { theme: option, glow: stored }))(isFive, 'showIf');
    expect(holds('dim')).toBe(true);
    expect(holds('light')).toBe(false);
  });

  it('reads one in an entry, and one whose selector the schema drawn over declares', () => {
    const schema: PrefGroup = { name: 'Rows', children: {} };
    const over: PrefGroup = { name: 'Look', children: { theme } };
    const holds = (option: string) =>
      prefJudge(schema, prefReader(schema, { theme: option }, over), { item: glow, value: stored }, over)({ ...isFive, path: '', from: 'item' }, 'showIf');
    expect(holds('dark')).toBe(true);
    expect(holds('light')).toBe(false);
  });

  it('reads one whose selector lacks its options', () => {
    const mode = { kind: 'enum', name: 'Mode', description: '', default: 'a' } as PrefLeaf;
    const size: PrefLeaf = { kind: 'number', name: 'Size', description: '', default: 1, scopes: [{ selector: 'mode' }] };
    const read = prefReader({ name: 'T', children: { mode, size } }, {});
    expect(read('size')).toBe(1);
  });

  it('looks a selector up once for its schema, however many readers are made over it', () => {
    let lookups = 0;
    const leaves = { theme: { ...theme, groups: undefined, options: [{ value: 'light', label: 'Light' }] }, glow };
    const schema: PrefSection = {
      name: 'Look',
      get members() {
        lookups++;
        return leaves;
      },
    };
    const lookupsOf = (path: string, over?: PrefSection) => {
      const read = prefReader(schema, { theme: 'light', glow: stored }, over);
      lookups = 0;
      read(path);
      return lookups;
    };
    for (const over of [undefined, { name: 'Over', members: {} }]) {
      lookupsOf('glow', over);
      const selector = lookupsOf('theme', over);
      expect(selector).toBeGreaterThan(0);
      // The leaf's own lookup and its selector's, which a read made before there were parents.
      expect(lookupsOf('glow', over)).toBe(2 * selector);
    }
  });

  it('reads one schema through each schema it is drawn over', () => {
    const schema: PrefGroup = { name: 'Rows', children: { glow } };
    const plain: PrefGroup = { name: 'Look', children: { theme: { ...theme, groups: [] } } };
    const grouped: PrefGroup = { name: 'Look', children: { theme } };
    const readOver = (over: PrefGroup) => prefReader(schema, { theme: 'dim', glow: stored }, over)('glow');
    expect([readOver(plain), readOver(grouped), readOver(plain)]).toEqual([1, 5, 1]);
  });
});
