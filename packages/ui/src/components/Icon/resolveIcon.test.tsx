import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { withIcons } from '../../testing/withIcons';
import { icon } from '../../icons.gen';
import { resolveIcon } from './resolveIcon';

/** Path data from `ui:unknown`'s question mark, which a name the registry lacks draws in development. */
const PLACEHOLDER_PATH = 'M 7.5 8 Q 7.5 5.5 10 5.5';

let warn: MockInstance<typeof console.warn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

it('draws a qualified name, at the size asked for', () => {
  const { container } = render(<>{resolveIcon(icon('close'), 16)}</>, { wrapper: withIcons });
  expect(container.querySelector('svg')).toHaveAttribute('width', '16');
});

it('takes a qualified string read from data', () => {
  const { container } = render(<>{resolveIcon('ui:close')}</>, { wrapper: withIcons });
  expect(container.querySelector('svg')).toHaveAttribute('width', '14');
  expect(warn).not.toHaveBeenCalled();
});

it('draws nothing for a bare or malformed string', () => {
  expect(resolveIcon(undefined)).toBeUndefined();
  expect(resolveIcon('bold')).toBeUndefined();
  expect(resolveIcon('toString')).toBeUndefined();
  expect(resolveIcon('ui:a:b')).toBeUndefined();
});

it('draws nothing, and warns, for a value JSON cannot write', () => {
  const cyclic: Record<string, unknown> = { name: 3 };
  cyclic.self = cyclic;
  expect(resolveIcon(1n)).toBeUndefined();
  expect(resolveIcon(cyclic)).toBeUndefined();
  expect(warn).toHaveBeenCalledTimes(2);
});

// A prefs schema loaded as JSON reaches resolveIcon as plain strings.
describe('a name read from data', () => {
  const namesIn = (json: string) => (JSON.parse(json) as { icons: string[] }).icons;

  it('draws the placeholder for a qualified name no table holds, and warns once', () => {
    const names = namesIn('{ "icons": ["ui:neverDrawn", "ui:neverDrawn"] }');
    const { container } = render(<>{names.map((name, i) => <span key={i}>{resolveIcon(name)}</span>)}</>, { wrapper: withIcons });
    const svgs = container.querySelectorAll('svg');
    expect(svgs).toHaveLength(2);
    expect(svgs[0]!.innerHTML).toContain(PLACEHOLDER_PATH);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('"ui:neverDrawn"');
  });

  it('draws nothing for a bare name, and warns once', () => {
    const names = namesIn('{ "icons": ["neverQualified", "neverQualified"] }');
    const { container } = render(<>{names.map((name, i) => <span key={i}>{resolveIcon(name)}</span>)}</>, { wrapper: withIcons });
    expect(container.querySelector('svg')).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('"neverQualified" is not qualified');
  });

  it('draws a name and a mark read as { name, mark }', () => {
    const [spec] = (JSON.parse('{ "icons": [{ "name": "ui:formPage", "mark": "ui:markAdd" }] }') as { icons: unknown[] }).icons;
    const { container } = render(<>{resolveIcon(spec)}</>, { wrapper: withIcons });
    expect(container.querySelector('mask')).not.toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });
});

it('forgets the oldest of the invalid values it warned of past 256, and warns of one again', () => {
  const values = Array.from({ length: 300 }, (_, i) => `bounded-${i}`);
  for (const v of values) resolveIcon(v);
  expect(warn).toHaveBeenCalledTimes(300);
  resolveIcon(values[0]);
  expect(warn).toHaveBeenCalledTimes(301);
  resolveIcon(values[299]);
  expect(warn).toHaveBeenCalledTimes(301);
});
