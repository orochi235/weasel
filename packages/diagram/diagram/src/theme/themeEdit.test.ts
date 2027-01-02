import { describe, expect, it } from 'vitest';
import {
  addThemeRole, editableTheme, forkTheme, isShippedTheme, removeThemeRole, renameThemeRole, setThemeValue, themeRoles,
  themeValue, type ThemePath,
} from './themeEdit';
import { DIAGRAM_THEMES } from './themes';
import type { DiagramTheme } from './types';

const paper = DIAGRAM_THEMES.paper!;
const snapshot = JSON.stringify(paper);

describe('forkTheme', () => {
  it('copies a shipped theme as a custom one named for it, and leaves the shipped one alone', () => {
    const fork = forkTheme(paper);
    expect(fork.name).toBe('Paper (edited)');
    expect(fork.id).not.toBe(paper.id);
    expect(isShippedTheme(paper)).toBe(true);
    expect(isShippedTheme(fork)).toBe(false);
    const edited = setThemeValue(fork, ['roles', 'default', 'fill'], '#ff0000');
    expect(edited.roles.default!.fill).toBe('#ff0000');
    expect(JSON.stringify(paper)).toBe(snapshot);
  });

  it('starts from a shipped theme no write can reach, and gives a copy that takes one', () => {
    expect(() => { paper.font.size = 99; }).toThrow(TypeError);
    expect(() => { (paper.roles.default as { fill: string }).fill = '#ff0000'; }).toThrow(TypeError);
    expect(() => { (paper.lane.bodies[0] as { fill: string }).fill = '#ff0000'; }).toThrow(TypeError);
    const fork = forkTheme(paper);
    fork.font.size = 20;
    expect(fork.font.size).toBe(20);
    expect(paper.font.size).toBe(12);
  });

  it('forks only a shipped theme: a custom one is edited in place', () => {
    const fork = editableTheme(paper);
    expect(fork).not.toBe(paper);
    expect(editableTheme(fork)).toBe(fork);
  });
});

describe('setThemeValue', () => {
  const cases: [ThemePath, string | number][] = [
    [['roles', 'accent', 'stroke'], '#010203'],
    [['roles', 'muted', 'text'], '#010204'],
    [['edge', 'stroke'], '#010205'],
    [['label', 'fill'], '#010206'],
    [['container', 'fill'], '#010207'],
    [['lane', 'header', 'stroke'], '#010208'],
    [['lane', 'bodies', 1, 'fill'], '#010209'],
    [['page'], '#01020a'],
    [['font', 'family'], 'serif'],
    [['font', 'size'], 16],
    [['series', 2], '#01020b'],
    [['roles', 'accent', 'header'], '#01020c'],
    [['container', 'headerText'], '#01020d'],
    [['edge', 'label'], '#01020e'],
  ];
  it.each(cases)('sets %j', (path, value) => {
    const next = setThemeValue(forkTheme(paper), path, value);
    expect(themeValue(next, path)).toBe(value);
    expect(themeValue(paper, path)).not.toBe(value);
  });

  it('leaves every other value as it was', () => {
    const fork = forkTheme(paper);
    const next = setThemeValue(fork, ['roles', 'accent', 'fill'], '#000000');
    expect(next.roles.default).toBe(fork.roles.default);
    expect(next.roles.accent!.stroke).toBe(fork.roles.accent!.stroke);
    expect(next.edge).toBe(fork.edge);
  });
});

describe('roles', () => {
  it('adds a role in the default role colors, named and listed after the shipped ones', () => {
    const { theme, id } = addThemeRole(forkTheme(paper), 'Critical path');
    expect(id).toBe('critical-path');
    expect(theme.roles[id]).toEqual(paper.roles.default);
    expect(themeRoles(theme).at(-1)).toEqual({ id, label: 'Critical path' });
    expect(addThemeRole(theme, 'Critical path').id).toBe('critical-path-2');
  });

  it('renames a role without changing the id shapes name it by', () => {
    const theme = renameThemeRole(forkTheme(paper), 'accent', 'Highlight');
    expect(themeRoles(theme).find((r) => r.id === 'accent')?.label).toBe('Highlight');
    expect(theme.roles.accent).toEqual(paper.roles.accent);
  });

  it('removes a role, but never the default one', () => {
    const fork: DiagramTheme = forkTheme(paper);
    const theme = removeThemeRole(fork, 'warning');
    expect(theme.roles.warning).toBeUndefined();
    expect(themeRoles(theme).map((r) => r.id)).not.toContain('warning');
    expect(removeThemeRole(fork, 'default')).toBe(fork);
  });

  it('drops a removed role’s label with it', () => {
    const { theme, id } = addThemeRole(forkTheme(paper), 'Extra');
    expect(removeThemeRole(theme, id).roleLabels?.[id]).toBeUndefined();
  });
});

describe('roles named like Object.prototype members', () => {
  it('are roles only when the theme holds them', () => {
    const fork = forkTheme(paper);
    expect(addThemeRole(fork, 'Constructor').id).toBe('constructor');
    expect(renameThemeRole(fork, 'toString', 'X')).toBe(fork);
    expect(removeThemeRole(fork, 'valueOf')).toBe(fork);
    const own = { ...fork, roles: { ...fork.roles, toString: { ...fork.roles.default! } } };
    delete (own as { roleLabels?: unknown }).roleLabels;
    expect(themeRoles(own).find((r) => r.id === 'toString')?.label).toBe('toString');
  });

  it('refuses a path through a role, a lane body or a series color the theme lacks', () => {
    const theme = DIAGRAM_THEMES.paper!;
    const n = theme.series.length;
    expect(() => setThemeValue(theme, ['roles', 'new', 'fill'], '#f00')).toThrow(RangeError);
    expect(() => setThemeValue(theme, ['lane', 'bodies', 5, 'fill'], '#f00')).toThrow(RangeError);
    expect(() => setThemeValue(theme, ['series', n + 1], '#f00')).toThrow(RangeError);
    expect(() => setThemeValue(theme, ['series', -1], '#f00')).toThrow(RangeError);
    expect(setThemeValue(theme, ['series', n], '#f00').series).toEqual([...theme.series, '#f00']);
    expect(setThemeValue(theme, ['roles', 'accent', 'fill'], '#f00').roles.accent!.fill).toBe('#f00');
  });
});

describe('an edit the theme checker would refuse', () => {
  const fork = forkTheme(paper);
  it('throws rather than make a theme a document would read back as another', () => {
    expect(() => setThemeValue(fork, ['font', 'size'], 0)).toThrow(RangeError);
    expect(() => setThemeValue(fork, ['font', 'size'], Number.NaN)).toThrow(RangeError);
    expect(() => setThemeValue(fork, ['roles', 'default', 'fill'], 'notacolor')).toThrow(RangeError);
    expect(() => setThemeValue(fork, ['font', 'family'], '')).toThrow(RangeError);
    expect(() => addThemeRole(fork, '')).toThrow(RangeError);
    expect(() => renameThemeRole(fork, 'accent', '')).toThrow(RangeError);
  });
});
