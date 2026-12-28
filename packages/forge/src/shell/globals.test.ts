import { type ConfigBranch, type ConfigNode, f } from '@weasel-js/labkit/config';
import { pref } from '@weasel-js/prefs-schema';
import { describe, expect, it } from 'vitest';
import {
  effectiveGlobals,
  FOLLOW_APP,
  followApp,
  type GlobalDeclarations,
  isForgePath,
  labGlobals,
  labOptions,
  storyConfig,
  withGlobals,
  writeStoryConfig,
} from './globals';

const declarations: GlobalDeclarations = {
  mode: {
    label: 'Mode',
    default: 'auto',
    options: [
      { value: 'auto', label: 'Auto' },
      { value: 'light', label: 'Light' },
      { value: 'dark', label: 'Dark' },
    ],
  },
  font: { label: 'Font', default: 'oswald', options: [{ value: 'oswald', label: 'Oswald' }, { value: 'inter', label: 'Inter' }] },
};

describe('labGlobals', () => {
  it('takes each declared default when nothing is stored', () => {
    expect(labGlobals(declarations, undefined)).toEqual({ mode: 'auto', font: 'oswald' });
  });

  it('keeps stored values an option offers, and drops undeclared keys and values no option offers', () => {
    expect(labGlobals(declarations, { mode: 'dark', font: 'comic', gone: 'x' })).toEqual({ mode: 'dark', font: 'oswald' });
  });

  it('moves a value its `shows` hides to the nearest option that shows, the earlier on a tie', () => {
    const sizes = ['xs', 's', 'm', 'l', 'xl'].map((value) => ({ value, label: value }));
    const onlyFor: Record<string, string[]> = { oswald: ['s', 'xl'], inter: ['xs', 'm', 'xl'] };
    const shaped: GlobalDeclarations = {
      ...declarations,
      size: { label: 'Size', default: 'm', options: sizes, shows: (value, globals) => onlyFor[String(globals.font)]!.includes(value) },
    };
    expect(labGlobals(shaped, { font: 'oswald', size: 'm' }).size).toBe('s');
    expect(labGlobals(shaped, { font: 'oswald', size: 'l' }).size).toBe('xl');
    expect(labGlobals(shaped, { font: 'inter', size: 'l' }).size).toBe('m');
    expect(labGlobals(shaped, { font: 'inter', size: 'xs' }).size).toBe('xs');
  });

  it('moves a value whose option is disabled to the nearest enabled one, the default included', () => {
    const blocked: GlobalDeclarations = {
      mode: {
        ...declarations.mode!,
        options: declarations.mode!.options.map((o) => (o.value === 'light' ? { ...o, disabled: true } : o)),
        default: 'light',
      },
    };
    expect(labGlobals(blocked, undefined).mode).toBe('auto');
    expect(labGlobals(blocked, { mode: 'dark' }).mode).toBe('dark');
  });
});

describe('labGlobals over globals whose `shows` depend on each other', () => {
  const pairs = (...values: string[]) => values.map((value) => ({ value, label: value }));
  const chained: GlobalDeclarations = {
    preset: { label: 'Preset', default: 'phone', options: pairs('phone', 'desk') },
    display: {
      label: 'Display',
      default: 'lcd',
      options: pairs('oled', 'lcd'),
      shows: (value, globals) => globals.preset === 'phone' || value === 'lcd',
    },
    hdr: {
      label: 'HDR',
      default: 'sdr',
      options: pairs('hdr', 'sdr'),
      shows: (value, globals) => globals.display === 'oled' || value === 'sdr',
    },
  };

  it('asks a later `shows` with the value an earlier global fell back to', () => {
    const values = labGlobals(chained, { preset: 'desk', display: 'oled', hdr: 'hdr' });
    expect(values).toEqual({ preset: 'desk', display: 'lcd', hdr: 'sdr' });
  });

  it('applies only values the toolbar and menu offer at those same values', () => {
    const values = labGlobals(chained, { preset: 'desk', display: 'oled', hdr: 'hdr' });
    for (const [key, declaration] of Object.entries(chained)) {
      expect(labOptions(declaration, values).map((option) => option.value)).toContain(values[key]);
    }
  });

  it('keeps the stored choice once the global it hangs on shows it again', () => {
    expect(labGlobals(chained, { preset: 'phone', display: 'oled', hdr: 'hdr' })).toEqual({ preset: 'phone', display: 'oled', hdr: 'hdr' });
  });
});

describe('labGlobals where `shows` never settle', () => {
  /** Whether every value is one its lab control offers at the final values. */
  const offeredAtEnd = (decls: GlobalDeclarations, values: Record<string, unknown>) =>
    Object.entries(decls).every(([key, declaration]) =>
      labOptions(declaration, values).some((option) => option.value === values[key] && !option.disabled),
    );

  it('keeps the enabled fallback when the value it fell back from shows only under the fallback', () => {
    const selfish: GlobalDeclarations = {
      mode: {
        label: 'Mode',
        default: 'light',
        options: [
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ],
        shows: (value, globals) => value === 'dark' || globals.mode === 'dark',
      },
    };
    const values = labGlobals(selfish, undefined);
    expect(values).toEqual({ mode: 'dark' });
    expect(offeredAtEnd(selfish, values)).toBe(true);
  });

  it('settles a cycle between two globals on values both controls offer', () => {
    const ab = [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }];
    // x shows `a` only while y is `b`; y shows `b` only while x is `b`.
    const cycle: GlobalDeclarations = {
      x: { label: 'X', default: 'a', options: ab, shows: (value, globals) => value === 'b' || globals.y === 'b' },
      y: { label: 'Y', default: 'b', options: ab, shows: (value, globals) => value === 'a' || globals.x === 'b' },
    };
    for (const stored of [undefined, { x: 'a', y: 'b' }, { x: 'b', y: 'a' }, { x: 'a', y: 'a' }, { x: 'b', y: 'b' }]) {
      const values = labGlobals(cycle, stored);
      expect(offeredAtEnd(cycle, values), JSON.stringify(stored)).toBe(true);
      expect(labGlobals(cycle, values), JSON.stringify(stored)).toEqual(values);
    }
  });
});

describe('effectiveGlobals', () => {
  const lab = { mode: 'auto', font: 'oswald' };

  it('is the lab’s values when the trial pins nothing', () => {
    expect(effectiveGlobals(lab, undefined)).toBe(lab);
    expect(effectiveGlobals(lab, { mode: 'lab', font: 'lab' })).toBe(lab);
  });

  it('lets a pin whose value its declaration no longer offers follow the lab', () => {
    expect(effectiveGlobals(lab, { mode: 'sepia', font: 'inter' }, declarations)).toEqual({ mode: 'auto', font: 'inter' });
  });

  it('lets a pin whose option became disabled after it was stored follow the lab', () => {
    const pins = { mode: 'dark', font: 'inter' };
    expect(effectiveGlobals(lab, pins, declarations)).toEqual({ mode: 'dark', font: 'inter' });
    const disabled: GlobalDeclarations = {
      ...declarations,
      mode: { ...declarations.mode!, options: declarations.mode!.options.map((o) => (o.value === 'dark' ? { ...o, disabled: true } : o)) },
    };
    expect(effectiveGlobals(lab, pins, disabled)).toEqual({ mode: 'auto', font: 'inter' });
  });

  it('keeps a pin on an option the toolbar’s `shows` hides', () => {
    const hiding: GlobalDeclarations = { ...declarations, mode: { ...declarations.mode!, shows: (value) => value !== 'dark' } };
    expect(effectiveGlobals(lab, { mode: 'dark' }, hiding)).toEqual({ mode: 'dark', font: 'oswald' });
  });

  it('lets a pinned value win over the lab’s, leaving the rest following the lab', () => {
    expect(effectiveGlobals(lab, { mode: 'dark', font: 'lab' })).toEqual({ mode: 'dark', font: 'oswald' });
  });
});

describe('storyConfig', () => {
  it('strips the pins', () => {
    expect(storyConfig({ label: 'hi', $globals: { mode: 'dark' } })).toEqual({ label: 'hi' });
  });

  it('keeps the previous config when the last pin goes and the story entries stay the same', () => {
    const previous = storyConfig({ label: 'hi', $globals: { mode: 'dark' } });
    expect(storyConfig({ label: 'hi' }, previous)).toBe(previous);
    expect(storyConfig({ label: 'bye' }, previous)).toEqual({ label: 'bye' });
  });

  it('passes a config with no pins through as it is', () => {
    const config = { label: 'hi' };
    expect(storyConfig(config)).toBe(config);
  });

  it('returns the previous story config when only a pin changed', () => {
    const inner = { size: 4 };
    const previous = storyConfig({ label: 'hi', grid: inner, $globals: { mode: 'lab' } });
    expect(storyConfig({ label: 'hi', grid: inner, $globals: { mode: 'dark' } }, previous)).toBe(previous);
    expect(storyConfig({ label: 'bye', grid: inner, $globals: { mode: 'dark' } }, previous)).toEqual({ label: 'bye', grid: inner });
  });

  it('returns a new story config when its own keys change, though each reads undefined', () => {
    const previous = storyConfig({ a: undefined, $globals: {} });
    const next = storyConfig({ b: undefined, $globals: {} }, previous);
    expect(next).not.toBe(previous);
    expect(Object.keys(next as object)).toEqual(['b']);
  });

  it('keeps the previous story config over a NaN arg, and tells 0 from -0', () => {
    const previous = storyConfig({ n: Number.NaN, z: 0, $globals: {} });
    expect(storyConfig({ n: Number.NaN, z: 0, $globals: { mode: 'dark' } }, previous)).toBe(previous);
    expect(storyConfig({ n: Number.NaN, z: -0, $globals: {} }, previous)).not.toBe(previous);
  });

  it('strips a playhead an older forge kept in the config, and a change to it alone is no change', () => {
    const previous = storyConfig({ label: 'hi', $playhead: 1000 });
    expect(previous).toEqual({ label: 'hi' });
    expect(storyConfig({ label: 'hi', $playhead: 2000 }, previous)).toBe(previous);
  });
});

describe('isForgePath', () => {
  it('names the keys a story may not write', () => {
    expect(isForgePath('$playhead')).toBe(true);
    expect(isForgePath('$globals')).toBe(true);
    expect(isForgePath('$globals.mode')).toBe(true);
    expect(isForgePath('$globalsx')).toBe(false);
    expect(isForgePath('label')).toBe(false);
  });
});

describe('withGlobals', () => {
  const schema = f.schema({ label: f.string('hi') });

  it('leaves a schema alone when nothing is declared', () => {
    expect(withGlobals(schema, {})).toBe(schema);
  });

  it('appends a $globals group of lab-following enums, under a Globals section', () => {
    const out = withGlobals(schema, declarations);
    expect(Object.keys(out.nodes)).toEqual(['label', '$globals']);
    expect(out.defaults()).toEqual({ label: 'hi', $globals: { mode: 'lab', font: 'lab' } });
    const group = out.nodes.$globals as ConfigBranch;
    expect(group.options.section).toEqual({ label: 'Globals', layout: 'inline', pack: 'pairs', className: 'fg-globals-pins' });
    const mode = group.children.mode as ConfigNode<string>;
    expect(mode.kind).toBe('enum');
    expect(mode.annotations.name).toBe('Mode');
    expect(mode.annotations.options).toEqual([
      { value: 'lab', label: 'Lab' },
      ...declarations.mode!.options,
    ]);
  });
});

describe('withGlobals over a schema with more than nodes', () => {
  it('keeps what the schema is drawn over, what it admits, and its own starting config', () => {
    const over = pref.group('Prefs', { accent: pref.string('Accent', 'teal') });
    const base = f.schema({ label: f.string('hi') }, { over }).admits('doc');
    const schema = { ...base, defaults: () => ({ label: 'custom' }) };
    const out = withGlobals(schema, declarations);
    expect(out.over).toBe(over);
    expect(out.admitted).toEqual(['doc']);
    expect(out.defaults()).toEqual({ label: 'custom', $globals: { mode: 'lab', font: 'lab' } });
  });
});

describe('a global declared in a section', () => {
  it('pins at the same path, under that heading inside Globals', () => {
    const out = withGlobals(f.schema({}), { ...declarations, font: { ...declarations.font!, section: 'Fonts' } });
    expect(out.defaults()).toEqual({ $globals: { mode: 'lab', font: 'lab' } });
    const { children } = out.nodes.$globals as ConfigBranch;
    expect((children.font as ConfigNode<string>).options.section).toEqual({ label: 'Fonts', layout: 'inline', pack: 'pairs' });
    expect((children.mode as ConfigNode<string>).options.section).toBeUndefined();
  });
});

describe('a global that follows the app', () => {
  const following: GlobalDeclarations = {
    ...declarations,
    mode: { ...declarations.mode!, default: FOLLOW_APP, follows: (chrome) => chrome.mode },
  };

  it('keeps App as a lab value only where the declaration follows the app', () => {
    expect(labGlobals(following, undefined).mode).toBe(FOLLOW_APP);
    expect(labGlobals(following, { mode: FOLLOW_APP }).mode).toBe(FOLLOW_APP);
    expect(labGlobals(declarations, { mode: FOLLOW_APP }).mode).toBe('auto');
  });

  it('offers App first in the lab’s options, and never as a trial’s pin', () => {
    expect(labOptions(following.mode!, {}).map((option) => option.value)).toEqual([FOLLOW_APP, 'auto', 'light', 'dark']);
    expect(labOptions(declarations.mode!, {}).map((option) => option.value)).toEqual(['auto', 'light', 'dark']);
    const group = withGlobals(f.schema({}), following).nodes.$globals as ConfigBranch;
    const pins = (group.children.mode as ConfigNode<string>).annotations.options ?? [];
    expect(pins.map((option) => option.value)).toEqual(['lab', 'auto', 'light', 'dark']);
  });

  it('asks a `shows` with App resolved to what the chrome says, and keeps App as the lab value', () => {
    const screens: GlobalDeclarations = {
      mode: following.mode!,
      screen: {
        label: 'Screen',
        default: 'lcd',
        options: [{ value: 'lcd', label: 'LCD' }, { value: 'oled', label: 'OLED' }],
        shows: (value, globals) => globals.mode === 'dark' || value !== 'oled',
      },
    };
    expect(labGlobals(screens, { mode: FOLLOW_APP, screen: 'oled' }, { mode: 'dark' })).toEqual({ mode: FOLLOW_APP, screen: 'oled' });
    expect(labGlobals(screens, { mode: FOLLOW_APP, screen: 'oled' }, { mode: 'light' }).screen).toBe('lcd');
  });

  it('falls back to App when no explicit option is shown and enabled', () => {
    const only: GlobalDeclarations = {
      mode: {
        ...following.mode!,
        options: following.mode!.options.map((o) => (o.value === 'dark' ? o : { ...o, disabled: true })),
        shows: (value) => value !== 'dark',
      },
    };
    expect(labGlobals(only, { mode: 'dark' }).mode).toBe(FOLLOW_APP);
    expect(labGlobals(declarations, { mode: 'dark' }).mode).toBe('dark');
  });

  it('resolves App to what the app’s chrome says, leaving every other value alone', () => {
    expect(followApp(following, { mode: FOLLOW_APP, font: 'inter' }, { mode: 'dark' })).toEqual({ mode: 'dark', font: 'inter' });
    const picked = { mode: 'light', font: 'inter' };
    expect(followApp(following, picked, { mode: 'dark' })).toBe(picked);
  });
});

describe('writeStoryConfig', () => {
  it.each([{ label: 'old' }, null])('strips reserved keys when replacing %j', (config) => {
    const writes: unknown[] = [];
    writeStoryConfig(config, (path, value) => writes.push([path, value]), '', { label: 'new', $globals: { mode: 'dark' } });
    expect(writes).toEqual([['', { label: 'new' }]]);
  });
});

it('settles dependent global choices through every offered level', () => {
  const options = Array.from({ length: 9 }, (_, index) => ({ value: String(index), label: String(index) }));
  const level = { label: 'Level', default: '0', options };
  expect(labGlobals({
    first: { ...level, shows: (value, globals) => value === String(Math.min(Number(globals.second) + 1, 8)) },
    second: { ...level, shows: (value, globals) => value === globals.first },
  }, {})).toEqual({ first: '8', second: '8' });
});

it('keeps a global on an enabled option when all enabled options are hidden', () => {
  const declarations: GlobalDeclarations = {
    level: {
      label: 'Level',
      default: 'legacy',
      options: [{ value: 'legacy', label: 'Legacy', disabled: true }, { value: 'current', label: 'Current' }],
      shows: () => false,
    },
  };
  expect(labGlobals(declarations, {})).toEqual({ level: 'current' });
  expect(labGlobals(declarations, { level: 'legacy' })).toEqual({ level: 'current' });
});
