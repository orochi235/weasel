import { describe, it, expect } from 'vitest';
import { parseKeyRoute, formatKeyRoute, keyRouteToSpec, foldKeyRoute } from './keyRouteGrammar';
import { parseRoute } from './routeGrammar';

describe('parseKeyRoute', () => {
  it('parses a bare key', () => {
    expect(parseKeyRoute('ArrowDown')).toEqual({ key: 'ArrowDown', optionalMods: [] });
  });

  it('parses one optional modifier', () => {
    expect(parseKeyRoute('ArrowDown?shift')).toEqual({ key: 'ArrowDown', optionalMods: ['shift'] });
  });

  it('parses multiple optional modifiers in input order', () => {
    expect(parseKeyRoute('ArrowDown?shift?alt')).toEqual({ key: 'ArrowDown', optionalMods: ['shift', 'alt'] });
  });

  it('reads a leading "?" as the question-mark key', () => {
    expect(parseKeyRoute('?')).toEqual({ key: '?', optionalMods: [] });
    expect(parseKeyRoute('??alt')).toEqual({ key: '?', optionalMods: ['alt'] });
    expect(formatKeyRoute({ key: '?', optionalMods: ['alt'] })).toBe('??alt');
    expect(() => parseKeyRoute('?shift')).toThrow();
  });

  it('rejects an unknown optional modifier', () => {
    expect(() => parseKeyRoute('ArrowDown?cape')).toThrow(/unknown optional modifier/i);
  });

  it('rejects duplicate optional modifiers', () => {
    expect(() => parseKeyRoute('ArrowDown?shift?shift')).toThrow(/duplicate optional modifier/i);
  });

  it('reads "*" as the wildcard everywhere, so it never names the asterisk key', () => {
    expect(() => parseKeyRoute('*?shift')).toThrow(/Asterisk/);
    expect(parseKeyRoute('Asterisk?shift')).toEqual({ key: 'Asterisk', optionalMods: ['shift'] });
  });

  it('rejects empty key', () => {
    expect(() => parseKeyRoute('')).toThrow(/empty/i);
  });
});

describe('formatKeyRoute', () => {
  it('round-trips bare key', () => {
    const r = { key: 'Enter', optionalMods: [] };
    expect(parseKeyRoute(formatKeyRoute(r))).toEqual(r);
  });

  it('round-trips with optional mods', () => {
    const r = { key: 'ArrowDown', optionalMods: ['shift' as const, 'alt' as const] };
    expect(parseKeyRoute(formatKeyRoute(r))).toEqual(r);
  });
});

describe('keyRouteToSpec', () => {
  it('converts ?shift to mods.shift = "optional"', () => {
    expect(keyRouteToSpec({ key: 'ArrowDown', optionalMods: ['shift'] }))
      .toEqual({ kind: 'key', key: 'ArrowDown', mods: { shift: 'optional' } });
  });

  it('returns no mods for bare key', () => {
    expect(keyRouteToSpec({ key: 'Enter', optionalMods: [] }))
      .toEqual({ kind: 'key', key: 'Enter' });
  });

  it('propagates every optional modifier as mods.<name>: "optional"', () => {
    expect(keyRouteToSpec({ key: 'ArrowDown', optionalMods: ['mod', 'shift', 'alt', 'ctrl', 'meta'] }))
      .toEqual({
        kind: 'key',
        key: 'ArrowDown',
        mods: { mod: 'optional', shift: 'optional', alt: 'optional', ctrl: 'optional', meta: 'optional' },
      });
  });
});

describe('foldKeyRoute', () => {
  it('names the key by the one name a route writes for it', () => {
    expect(foldKeyRoute(parseRoute('[*:*] keyDown(Esc)')).arg).toBe('Escape');
    expect(foldKeyRoute(parseRoute('[*:*] keyDown(esc?alt)'))).toEqual({ arg: 'Escape', modifiers: { alt: 'optional' } });
    expect(foldKeyRoute(parseRoute('[*:*] keyDown(space)')).arg).toBe('Space');
    expect(foldKeyRoute(parseRoute('[*:*] keyDown(a)')).arg).toBe('a');
  });
});
