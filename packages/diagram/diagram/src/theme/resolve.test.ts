import { describe, expect, it, vi } from 'vitest';
import { dataRegionStyle } from '../dataStyles';
import { diagramThemeFrom, roleEdgeStyle, roleStyle, themeDocValue } from './resolve';
import { DIAGRAM_THEMES } from './themes';

const paper = DIAGRAM_THEMES.paper!;
const PROTO_KEYS = ['constructor', 'toString', 'valueOf', 'hasOwnProperty'];

describe('theme lookups by a name from data', () => {
  it.each(PROTO_KEYS)('reads %s as no theme, falling back', (key) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(diagramThemeFrom(key, paper)).toBe(paper);
    warn.mockRestore();
  });

  it('falls back for an id no shipped theme has, warning once per id', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(diagramThemeFrom('papper', paper)).toBe(paper);
    expect(diagramThemeFrom('papper', paper)).toBe(paper);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain("no theme named 'papper'");
    warn.mockRestore();
  });

  it.each(PROTO_KEYS)('reads role %s as the default role', (key) => {
    expect(roleStyle(paper, key)).toBe(paper.roles[paper.defaultRole]);
  });

  it.each(PROTO_KEYS)('draws a connector in role %s with the theme connector', (key) => {
    expect(roleEdgeStyle(paper, key)).toEqual(roleEdgeStyle(paper));
  });

  it.each(PROTO_KEYS)('draws a container in role %s with the theme container', (key) => {
    expect(dataRegionStyle({ role: 'container', style: key }, paper)).toEqual(paper.container);
  });

  it('writes a custom theme with a prototype-key id whole', () => {
    const custom = { ...paper, id: 'constructor' };
    expect(themeDocValue(custom)).toBe(custom);
    expect(themeDocValue(paper)).toBe('paper');
  });

  it.each([
    ['no roles', (t: Record<string, unknown>) => { t.roles = {}; }],
    ['its roles key missing', (t: Record<string, unknown>) => { delete t.roles; }],
    ['a default role it lacks', (t: Record<string, unknown>) => { t.defaultRole = 'nope'; }],
    ['no edge', (t: Record<string, unknown>) => { delete t.edge; }],
    ['no font', (t: Record<string, unknown>) => { delete t.font; }],
  ])('falls back for a whole theme with %s, warning once', (_, spoil) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const bad = structuredClone(paper) as unknown as Record<string, unknown>;
    spoil(bad);
    const night = DIAGRAM_THEMES.night!;
    expect(diagramThemeFrom(bad, night)).toBe(night);
    expect(diagramThemeFrom(bad, night)).toBe(night);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('takes a whole theme that checks', () => {
    const custom = { ...structuredClone(paper), id: 'mine' };
    expect(diagramThemeFrom(custom)).toBe(custom);
  });

  it('checks a theme again after it is changed in place', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const theme = { ...structuredClone(paper), id: 'mine' };
    const style = theme.roles.default as { fill: string };
    style.fill = 'not-a-color';
    expect(diagramThemeFrom(theme)).not.toBe(theme);
    style.fill = '#ffffff';
    expect(diagramThemeFrom(theme)).toBe(theme);
    style.fill = 'not-a-color';
    expect(diagramThemeFrom(theme)).not.toBe(theme);
    warn.mockRestore();
  });
});
