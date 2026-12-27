import { describe, expect, it } from 'vitest';
import { defineShellConfig } from '../config';
import { FOLLOW_APP } from './globals';

const options = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
];

describe('defineShellConfig', () => {
  it('accepts declarations that hold together', () => {
    const config = {
      globals: {
        mode: { label: 'Mode', options, default: FOLLOW_APP, follows: () => 'a' },
        density: { label: 'Density', options, default: 'b', under: 'mode' },
      },
      loupe: { modeGlobal: 'mode' },
    };
    expect(defineShellConfig(config)).toBe(config);
  });

  it('throws on an `under` naming a missing global', () => {
    expect(() => defineShellConfig({ globals: { d: { label: 'D', options, default: 'a', under: 'moed' } } })).toThrow(
      /globals\.d\.under names "moed", which is not a declared global/,
    );
  });

  it('throws on an `under` naming a nested global', () => {
    const globals = {
      top: { label: 'Top', options, default: 'a' },
      mid: { label: 'Mid', options, default: 'a', under: 'top' },
      low: { label: 'Low', options, default: 'a', under: 'mid' },
    };
    expect(() => defineShellConfig({ globals })).toThrow(/globals\.low\.under names "mid", which is itself under "top"/);
  });

  it('throws on a default no option offers', () => {
    expect(() => defineShellConfig({ globals: { d: { label: 'D', options, default: 'c' } } })).toThrow(/globals\.d\.default is "c"/);
    expect(() => defineShellConfig({ globals: { d: { label: 'D', options, default: FOLLOW_APP } } })).toThrow(/default is "app"/);
  });

  it("throws on an option valued 'lab'", () => {
    const globals = { d: { label: 'D', options: [{ value: 'lab', label: 'Lab' }], default: 'lab' } };
    expect(() => defineShellConfig({ globals })).toThrow(/offers the value 'lab'/);
  });

  it("throws on an option valued 'app' where the declaration follows the app, and accepts one where it does not", () => {
    const appOptions = [{ value: FOLLOW_APP, label: 'App palette' }, ...options];
    const follows = { d: { label: 'D', options: appOptions, default: 'a', follows: () => 'a' } };
    expect(() => defineShellConfig({ globals: follows })).toThrow(/offers the value 'app', which .* to mean "follow the app's chrome"/);
    expect(() => defineShellConfig({ globals: { d: { label: 'D', options: appOptions, default: 'a' } } })).not.toThrow();
  });

  it('throws on a loupe.modeGlobal naming no global', () => {
    expect(() => defineShellConfig({ globals: {}, loupe: { modeGlobal: 'theme' } })).toThrow(/loupe\.modeGlobal names "theme"/);
    expect(() => defineShellConfig({})).not.toThrow();
  });
});

it('rejects global names that are split into multiple pin path segments', () => {
  const globals = { 'color.mode': { label: 'Color mode', options, default: 'a' } };
  expect(() => defineShellConfig({ globals })).toThrow(/path separator/);
});

it('rejects options sharing one stored value', () => {
  const globals = { d: { label: 'D', options: [...options, { label: 'Also A', value: 'a' }], default: 'a' } };
  expect(() => defineShellConfig({ globals })).toThrow(/duplicate option value "a"/);
});

it('rejects a global with an empty name, which no pin path can hold', () => {
  expect(() => defineShellConfig({ globals: { '': { label: 'Theme', options, default: 'a' } } })).toThrow(/global "" has no name/);
});

it('rejects a global with every option disabled, unless it can follow the app', () => {
  const off = options.map((option) => ({ ...option, disabled: true }));
  expect(() => defineShellConfig({ globals: { d: { label: 'D', options: off, default: 'a' } } })).toThrow(/globals\.d disables every option/);
  expect(() => defineShellConfig({ globals: { d: { label: 'D', options: [off[0]!, options[1]!], default: 'a' } } })).not.toThrow();
  expect(() => defineShellConfig({ globals: { d: { label: 'D', options: off, default: 'a', follows: () => 'a' } } })).not.toThrow();
});
