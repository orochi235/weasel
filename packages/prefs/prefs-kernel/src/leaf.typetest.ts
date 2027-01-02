import { pref, type PrefGroup, type PrefLeaf, type PrefSection, type PrefValueBase } from './index';

declare module './index' {
  interface PrefHostKinds { 'test-declared': PrefValueBase<'test-declared', number> }
}

const base = { name: 'L', description: '' };
const options = [{ value: 'a', label: 'A' }];

const declared: PrefLeaf = { ...base, kind: 'test-declared', default: 1 };
const cleared: PrefLeaf = { ...base, kind: 'enum', default: undefined, clearable: true, options };
const union: PrefLeaf = { ...base, kind: 'union', default: {}, tag: 'type', variants: {} };
const stored = { read: (v: unknown) => v === 'on', write: (on: boolean) => (on ? 'on' : 'off') };
const encodedAuto: PrefLeaf = { ...base, kind: 'boolean', default: true, encoding: stored, auto: { on: true, value: 'on' } };
const encodedEnum: PrefLeaf = pref.enum('L', 'a', ['a', 'b'], { encoding: { read: () => 'a', write: (v: 'a' | 'b') => v } });
void declared; void cleared; void union; void encodedAuto; void encodedEnum;

// @ts-expect-error a clearable enum has no default
const pinned: PrefLeaf = { ...base, kind: 'enum', default: 'a', clearable: true, options };
// @ts-expect-error a union declares its variants
const bare: PrefLeaf = { ...base, kind: 'union', default: {}, tag: 'type' };
// @ts-expect-error a kind is declared in `PrefHostKinds`
const undeclared: PrefLeaf = { ...base, kind: 'test-undeclared', default: 1 };
// @ts-expect-error a declared kind holds what its interface says
const mistyped: PrefLeaf = { ...base, kind: 'test-declared', default: 'one' };
void pinned; void bare; void undeclared; void mistyped;

const branch = { ...base, kind: 'test-undeclared', default: {}, children: {}, members: {} } as const;
// @ts-expect-error a node with a `kind` is a leaf, so an undeclared one is no group
const group: PrefGroup = { name: '', children: { branch } };
// @ts-expect-error nor a section
const section: PrefSection = { name: '', members: { branch } };
void group; void section;
