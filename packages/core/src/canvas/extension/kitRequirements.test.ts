import { describe, it, expect } from 'vitest';
import { checkRequirements, satisfiesRange } from './kitRequirements';

describe('satisfiesRange', () => {
  const cases: [string, string, boolean][] = [
    ['1.7.0', '^1.7', true],
    ['1.9.3', '^1.7', true],
    ['2.0.0', '^1.7', false],
    ['1.6.9', '^1.7', false],
    ['0.3.4', '^0.3.1', true],
    ['0.4.0', '^0.3.1', false],
    ['0.0.3', '^0.0.3', true],
    ['0.0.4', '^0.0.3', false],
    ['1.7.5', '~1.7.2', true],
    ['1.8.0', '~1.7.2', false],
    ['1.9.0', '~1', true],
    ['1.4.0', '~*', true],
    ['1.4.0', '~x', true],
    ['0.9.0', '~0', true],
    ['1.0.0', '~0', false],
    ['1.7.3', '1.7.3', true],
    ['1.7.4', '1.7.3', false],
    ['1.7.4', '=1.7.3', false],
    ['1.7.9', '1.7', true],
    ['1.7.9', '1.7.x', true],
    ['1.8.0', '1.7.x', false],
    ['1.8.0', '1.x', true],
    ['5.0.0', '*', true],
    ['0.0.0-beta.1', '*', true],
    ['0.0.0-beta.1', '>=*', true],
    ['0.0.0-beta.1', '>=x', true],
    ['0.0.0-beta.1', '<=*', true],
    ['0.0.0-beta.1', '<*', false],
    ['0.0.0-beta.1', '>*', false],
    ['1.0.0-rc.1', '>=1.x', false],
    ['1.8.0', '>=1.7 <2', true],
    ['2.0.0', '>=1.7 <2', false],
    ['1.8.0', '>1.7', true],
    ['1.7.9', '>1.7', false],
    ['1.7.9', '<=1.7', true],
    ['1.8.0', '<=1.7', false],
    ['1.6.0', '<1.7', true],
    ['1.7.0', '<1.7', false],
    ['3.1.0', '^1.7 || ^3', true],
    ['2.1.0', '^1.7 || ^3', false],
    ['1.7.0-beta.1', '>=1.7.0', false],
    ['1.7.0-beta.1', '>=1.6.0', true],
    ['1.7.0+build.5', '1.7.0', true],
    ['2.0.0-rc.1', '^1.4.0', false],
    ['1.9.0-rc.1', '^1.4.0', true],
    ['2.0.0-rc.1', '>=1.7 <2', false],
    ['1.8.0-rc.1', '~1.7.2', false],
    ['1.8.0-beta.1', '1.7.x', false],
    ['2.0.0-rc.1', '<2.0.0-rc.2', true],
    ['2.0.0-rc.3', '<2.0.0-rc.2', false],
    ['1.8.0', '>= 1.7 < 2', true],
    ['2.0.0', '>= 1.7 < 2', false],
  ];
  it.each(cases)('%s against %s is %s', (version, range, expected) => {
    expect(satisfiesRange(version, range)).toBe(expected);
  });

  it('answers null for a range it cannot read', () => {
    expect(satisfiesRange('1.0.0', '1.0.0 - 2.0.0')).toBeNull();
    expect(satisfiesRange('1.0.0', 'latest')).toBeNull();
    expect(satisfiesRange('1.0.0', '')).toBeNull();
    expect(satisfiesRange('1.8.0', '1.x.7')).toBeNull();
    expect(satisfiesRange('1.8.0', '*.2')).toBeNull();
    expect(satisfiesRange('1.8.0', '1.x.x')).toBe(true);
  });

  it('rejects leading zeros in numeric version components', () => {
    for (const version of ['01.2.3', '1.02.3', '1.2.03']) {
      expect(satisfiesRange(version, '*')).toBeNull();
      expect(satisfiesRange('1.2.3', `^${version}`)).toBeNull();
    }
  });

  it('reads a prerelease or build tail only as semver writes one', () => {
    for (const range of ['^1.2.3-rc..1', '1.2.3-.rc', '1.2.3-rc.', '1.2.3-', '1.2.3-01', '1.2.3+b..1', '1.2.3+']) {
      expect(satisfiesRange('1.2.3', range), range).toBeNull();
    }
    for (const version of ['1.2.3-rc..1', '1.2.3-01', '1.2.3+']) {
      expect(satisfiesRange(version, '*'), version).toBeNull();
    }
    expect(satisfiesRange('1.2.3', '^1.2.3-rc.1')).toBe(true);
    expect(satisfiesRange('1.2.3-0', '>=1.2.3-0')).toBe(true);
    expect(satisfiesRange('1.2.3-1a', '>=1.2.3-0')).toBe(true);
    expect(satisfiesRange('1.2.3+b.01', '1.2.3')).toBe(true);
  });
});

describe('checkRequirements', () => {
  it('reports nothing when every requirement is met', () => {
    expect(checkRequirements({ core: '^1.7' }, { core: '1.8.2' })).toEqual([]);
  });

  it('reports an unmet requirement with the running version', () => {
    expect(checkRequirements({ core: '^2' }, { core: '1.8.2' })).toEqual([
      { package: 'core', range: '^2', running: '1.8.2', reason: 'unsatisfied' },
    ]);
  });

  it('reports a range it cannot read', () => {
    expect(checkRequirements({ core: 'latest' }, { core: '1.8.2' })).toEqual([
      { package: 'core', range: 'latest', running: '1.8.2', reason: 'invalid-range' },
    ]);
  });

  it('reports a malformed prerelease as a range it cannot read', () => {
    expect(checkRequirements({ core: '^1.2.3-rc..1' }, { core: '1.2.3' })).toEqual([
      { package: 'core', range: '^1.2.3-rc..1', running: '1.2.3', reason: 'invalid-range' },
    ]);
  });

  it('reports a package that does not report a version', () => {
    const requires = { hud: '^1' } as unknown as { core?: string };
    expect(checkRequirements(requires, { core: '1.8.2' })).toEqual([
      { package: 'hud', range: '^1', running: undefined, reason: 'unknown-package' },
    ]);
  });

  it('reports a package named like an Object.prototype member as unknown', () => {
    const requires = { constructor: '^1' } as unknown as { core?: string };
    expect(checkRequirements(requires, { core: '1.8.2' })).toEqual([
      { package: 'constructor', range: '^1', running: undefined, reason: 'unknown-package' },
    ]);
  });

  it('checks a real prerelease named unknown', () => {
    expect(checkRequirements({ core: '^2' }, { core: '1.9.0-unknown' })).toEqual([
      { package: 'core', range: '^2', running: '1.9.0-unknown', reason: 'unsatisfied' },
    ]);
  });

  it('skips a package whose build does not know its own version', () => {
    expect(checkRequirements({ core: '^9' }, { core: '0.0.0-unknown' })).toEqual([]);
  });
});

it('distinguishes an unreadable running version from an unreadable range', () => {
  expect(checkRequirements({ core: '^1.7' }, { core: 'development' })[0]?.reason).toBe('invalid-version');
  expect(checkRequirements({ core: 'invalid' }, { core: 'development' })[0]?.reason).toBe('invalid-range');
  expect(checkRequirements({ core: '^1.7' }, { core: '0.0.0-unknown' })).toEqual([]);
});

it('requires a complete numeric version before a build suffix', () => {
  for (const range of ['1+local', '~1.8+local', '1.8.x+local', '*+local']) {
    expect(satisfiesRange('1.8.0', range)).toBeNull();
  }
  expect(satisfiesRange('1.8.0', '1.8.0+local')).toBe(true);
});
