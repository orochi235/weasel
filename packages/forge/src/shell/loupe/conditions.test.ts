import { f } from '@weasel-js/labkit/config';
import { describe, expect, it } from 'vitest';
import { argsToSchema } from '../../csf/argsToSchema';
import { FOLLOW_APP, type GlobalDeclarations, type LabChrome } from '../globals';
import {
  argsFor,
  describeComparison,
  describeLens,
  type ForgeComparison,
  type LabConditions,
  type ResolveContext,
  resolveComparison,
} from './conditions';

const MODE = {
  label: 'Mode',
  default: 'auto',
  options: [
    { value: 'auto', label: 'Auto' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'sepia', label: 'Sepia' },
  ],
  follows: ({ mode }: LabChrome) => mode,
};
const DECLARATIONS: GlobalDeclarations = {
  mode: MODE,
  theme: {
    label: 'Theme',
    default: 'paper',
    options: [
      { value: 'paper', label: 'Paper' },
      { value: 'ocean', label: 'Ocean' },
    ],
  },
};
const OPPOSITE: ForgeComparison = { kind: 'opposite-mode' };
const ctx = (over: Partial<ResolveContext> = {}): ResolveContext => ({
  declarations: DECLARATIONS,
  modeGlobal: 'mode',
  prefersDark: false,
  labMode: 'light',
  ...over,
});

describe('resolveComparison: opposite mode', () => {
  it('flips light to dark and resolves auto by the OS scheme', () => {
    expect(resolveComparison(OPPOSITE, { mode: 'light', theme: 'paper' }, ctx()).globals).toEqual({ mode: 'dark', theme: 'paper' });
    expect(resolveComparison(OPPOSITE, { mode: 'dark' }, ctx()).globals.mode).toBe('light');
    expect(resolveComparison(OPPOSITE, { mode: 'auto' }, ctx({ prefersDark: true })).globals.mode).toBe('light');
    expect(resolveComparison(OPPOSITE, { mode: 'auto' }, ctx({ prefersDark: false })).globals.mode).toBe('dark');
  });

  it('resolves App through the lab’s own mode, and an auto lab through the OS', () => {
    expect(resolveComparison(OPPOSITE, { mode: FOLLOW_APP }, ctx({ labMode: 'dark' })).globals.mode).toBe('light');
    expect(resolveComparison(OPPOSITE, { mode: FOLLOW_APP }, ctx({ labMode: 'auto', prefersDark: true })).globals.mode).toBe('light');
  });

  it("reads App as the mode's declaration follows the lab, and as an option of its own where it follows nothing", () => {
    const swap: Record<string, string> = { ink: 'paper', app: 'night' };
    const opposite = (value: string) => swap[value];
    const inked: GlobalDeclarations = { mode: { ...MODE, opposite, follows: ({ mode }) => (mode === 'dark' ? 'ink' : 'paper') } };
    expect(resolveComparison(OPPOSITE, { mode: FOLLOW_APP }, ctx({ declarations: inked, labMode: 'dark' })).globals.mode).toBe('paper');
    const { follows: _, ...own } = MODE;
    expect(resolveComparison(OPPOSITE, { mode: 'app' }, ctx({ declarations: { mode: { ...own, opposite } } })).globals.mode).toBe('night');
  });

  it('keeps showing the opposite after the lab mode changes', () => {
    // The comparison is chosen once and resolved on every render, against the lab as it is then.
    const chosen = OPPOSITE;
    expect(resolveComparison(chosen, { mode: FOLLOW_APP }, ctx({ labMode: 'light' })).globals.mode).toBe('dark');
    expect(resolveComparison(chosen, { mode: FOLLOW_APP }, ctx({ labMode: 'dark' })).globals.mode).toBe('light');
  });

  it('flips the globals it is given, so a trial pinned light under a dark lab flips to dark', () => {
    const trialOwn = { mode: 'light', theme: 'paper' };
    expect(resolveComparison(OPPOSITE, trialOwn, ctx({ labMode: 'dark' })).globals.mode).toBe('dark');
  });

  it('uses a declaration’s own opposite over the default swap', () => {
    const declarations: GlobalDeclarations = {
      ...DECLARATIONS,
      mode: { ...MODE, opposite: (value) => (value === 'light' ? 'sepia' : value === 'sepia' ? 'light' : undefined) },
    };
    expect(resolveComparison(OPPOSITE, { mode: 'light' }, ctx({ declarations })).globals.mode).toBe('sepia');
    expect(resolveComparison(OPPOSITE, { mode: 'sepia' }, ctx({ declarations })).globals.mode).toBe('light');
  });

  it('hands a declaration’s opposite the mode auto resolves to, and the globals it flips', () => {
    const seen: unknown[] = [];
    const declarations: GlobalDeclarations = {
      ...DECLARATIONS,
      mode: { ...MODE, opposite: (value, globals) => (seen.push([value, globals.theme]), 'light') },
    };
    resolveComparison(OPPOSITE, { mode: 'auto', theme: 'ocean' }, ctx({ declarations, prefersDark: true }));
    expect(seen).toEqual([['dark', 'ocean']]);
  });

  it('shows the story unchanged for a mode with no opposite', () => {
    const base = { mode: 'sepia', theme: 'paper' };
    expect(resolveComparison(OPPOSITE, base, ctx()).globals).toBe(base);
  });

  it('leaves args and DPR alone', () => {
    const r = resolveComparison(OPPOSITE, { mode: 'light' }, ctx());
    expect(r.args).toEqual({});
    expect(r.dpr).toBeNull();
  });
});

describe('describeComparison', () => {
  it('names opposite mode, a global by its labels, an arg and a DPR', () => {
    expect(describeComparison(OPPOSITE, DECLARATIONS)).toBe('Opposite mode');
    expect(describeComparison({ kind: 'custom', globals: { theme: 'ocean' } }, DECLARATIONS)).toBe('Theme: Ocean');
    expect(describeComparison({ kind: 'custom', args: { size: 3 } }, DECLARATIONS)).toBe('Arg size = 3');
    expect(describeComparison({ kind: 'custom', dpr: 2 }, DECLARATIONS)).toBe('DPR 2×');
  });

  it('joins several conditions, and names an undeclared global by its key and value', () => {
    expect(describeComparison({ kind: 'custom', globals: { theme: 'ocean', accent: 'red' }, dpr: 3 }, DECLARATIONS)).toBe(
      'Theme: Ocean, accent: red, DPR 3×',
    );
  });

  it('says when the mode it would flip has no opposite', () => {
    expect(describeComparison(OPPOSITE, DECLARATIONS, { base: { mode: 'sepia' }, ctx: ctx() })).toBe(
      "Opposite mode: no opposite for 'sepia'",
    );
    expect(describeComparison(OPPOSITE, DECLARATIONS, { base: { mode: 'light' }, ctx: ctx() })).toBe('Opposite mode');
  });
});

describe('describeLens', () => {
  const lab = (mode: string): LabConditions => ({
    labValues: { mode, theme: 'paper' },
    mode: 'light',
    declarations: DECLARATIONS,
    modeGlobal: 'mode',
  });
  const pinned = (mode: string) => ({ config: { $globals: { mode } } });

  it('says there is no opposite for a trial pinned to a mode without one, under a lab mode that has one', () => {
    expect(describeLens(OPPOSITE, lab('light'), pinned('sepia'), false)).toBe("Opposite mode: no opposite for 'sepia'");
  });

  it('names opposite mode for a trial pinned to a mode with one, under a lab mode that has none', () => {
    expect(describeLens(OPPOSITE, lab('sepia'), pinned('dark'), false)).toBe('Opposite mode');
    expect(describeLens(OPPOSITE, lab('sepia'), { config: {} }, false)).toBe("Opposite mode: no opposite for 'sepia'");
  });

  it('resolves opposite mode using the theme declared by the story', () => {
    const own = lab('light');
    own.declarations = { ...DECLARATIONS, mode: {
      ...MODE,
      opposite: (_, globals) => globals.theme === 'ink' ? 'dark' : undefined,
    } };
    expect(describeLens(OPPOSITE, own, { config: {}, storyGlobals: { theme: 'ink' } }, false)).toBe('Opposite mode');
  });

  it("names the story's own mode, which a copy keeps, over the toolbar's", () => {
    const story = { config: {}, storyGlobals: { mode: 'dark' } };
    expect(describeLens(OPPOSITE, lab('sepia'), story, false)).toBe('Opposite mode: the story declares mode=dark');
    const theme: ForgeComparison = { kind: 'custom', globals: { mode: 'light' } };
    expect(describeLens(theme, lab('sepia'), story, false)).toBe('Mode: Light (the story declares mode=dark)');
  });

  it('says a DPR applies to Pixels only on a lens that shows none', () => {
    const dpr: ForgeComparison = { kind: 'custom', dpr: 2 };
    expect(describeLens(dpr, lab('light'), { config: {} }, false)).toBe('DPR 2× (Pixels only)');
    expect(describeLens(dpr, lab('light'), { config: {} }, true)).toBe('DPR 2×');
  });
});

describe('comparisons on names every object answers to (found by conditions.pbt)', () => {
  it('leaves a mode named like an Object.prototype member with no opposite', () => {
    expect(resolveComparison(OPPOSITE, { mode: 'hasOwnProperty' }, ctx()).globals).toEqual({ mode: 'hasOwnProperty' });
    expect(describeComparison(OPPOSITE, DECLARATIONS, { base: { mode: 'constructor' }, ctx: ctx() })).toBe("Opposite mode: no opposite for 'constructor'");
  });

  it('reads no mode where the globals do not hold the mode global as their own', () => {
    expect(describeComparison(OPPOSITE, DECLARATIONS, { base: {}, ctx: ctx({ modeGlobal: 'toString' }) })).toBe("Opposite mode: no opposite for ''");
  });

  it('names a global the lab does not declare by its key, whatever the key', () => {
    const globals = JSON.parse('{"__proto__": "x", "constructor": "y"}') as Record<string, string>;
    expect(describeComparison({ kind: 'custom', globals }, DECLARATIONS)).toBe('__proto__: x, constructor: y');
  });
});

describe('a comparison’s args over a story other than the one it was chosen on', () => {
  const toggled = f.schema({ grid: f.boolean(false), size: f.enum('m', ['s', 'm', 'l']) });
  const spaced = f.schema({ grid: f.group({ spacing: f.number(8) }), size: f.enum('m', ['s', 'm']) });
  const bare = f.schema({ label: f.string('Go') });
  const args = { grid: true, size: 'l' };
  const custom: ForgeComparison = { kind: 'custom', args };

  it('applies each arg only where the story has a leaf at its path that takes its value', () => {
    expect(resolveComparison(custom, { mode: 'light' }, ctx(), toggled).args).toBe(args);
    // The grid here is a group, not a toggle; the size lists no 'l'.
    expect(resolveComparison(custom, { mode: 'light' }, ctx(), spaced).args).toEqual({});
    expect(resolveComparison(custom, { mode: 'light' }, ctx(), bare).args).toEqual({});
    expect(argsFor({ 'grid.spacing': 12, size: 's' }, spaced)).toEqual({ 'grid.spacing': 12, size: 's' });
    expect(argsFor({ 'grid.spacing': 'wide' }, spaced)).toEqual({});
  });

  it('skips options that the destination declares disabled', () => {
    const schema = f.schema({ mode: f.enum('simple', ['simple', 'advanced']).labels([
      { value: 'simple', label: 'Simple' },
      { value: 'advanced', label: 'Advanced', disabled: true },
    ]) });
    expect(argsFor({ mode: 'advanced' }, schema)).toEqual({});
    expect(argsFor({ mode: 'simple' }, schema)).toEqual({ mode: 'simple' });
  });

  it('rejects values of the wrong scalar kind even without defaults', () => {
    const schema = argsToSchema({}, { size: { control: 'number' }, label: { control: 'text' }, grid: { control: 'boolean' } });
    expect(argsFor({ size: 'large', label: 5, grid: 'on' }, schema)).toEqual({});
    expect(argsFor({ size: 5, label: 'Large', grid: true }, schema)).toEqual({ size: 5, label: 'Large', grid: true });
  });

  it('leaves the args as they are where the schema is unknown', () => {
    expect(resolveComparison(custom, { mode: 'light' }, ctx()).args).toBe(args);
    expect(resolveComparison(custom, { mode: 'light' }, ctx(), null).args).toBe(args);
  });

  it('answers the same object each time nothing changes, so a request comparing by reference posts nothing new', () => {
    const one = resolveComparison(custom, { mode: 'light' }, ctx(), spaced).args;
    expect(resolveComparison(custom, { mode: 'light' }, ctx(), spaced).args).toBe(one);
  });

  it('names an arg the story under the lens has no place for', () => {
    const lab: LabConditions = { labValues: { mode: 'light' }, mode: 'light', declarations: DECLARATIONS, modeGlobal: 'mode' };
    expect(describeLens(custom, lab, { config: {}, schema: spaced }, false)).toBe(
      'Arg grid = true (not in this story), Arg size = l (not in this story)',
    );
    expect(describeLens(custom, lab, { config: {}, schema: toggled }, false)).toBe('Arg grid = true, Arg size = l');
  });
});
