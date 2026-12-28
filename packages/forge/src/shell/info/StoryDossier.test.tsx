import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Dossier } from './dossier';
import { StoryDossier } from './StoryDossier';

const dossier = (value: unknown): Dossier => ({
  id: 'x--a',
  title: 'X',
  name: 'A',
  exportName: 'A',
  file: '/x.stories.tsx',
  library: 'x',
  args: [{ path: 'mask', label: 'mask', kind: 'value', default: value, value }],
  argsPending: false,
});

describe('StoryDossier', () => {
  it('prints an object arg holding a bigint', () => {
    render(<StoryDossier dossier={dossier({ mask: 1n })} />);
    expect(screen.getAllByText('{"mask":"1n"}')).toHaveLength(2);
  });

  it('prints an object arg that holds itself', () => {
    const looped: Record<string, unknown> = { name: 'loop', pattern: /cat/g };
    looped.self = looped;
    render(<StoryDossier dossier={dossier(looped)} />);
    expect(screen.getAllByText('{"name":"loop","pattern":/cat/g,"self":{"$type":"cycle"}}')).toHaveLength(2);
  });

  it('prints a populated Map and Set by their contents, apart from empty ones', () => {
    const { unmount } = render(<StoryDossier dossier={dossier(new Map([['a', 1]]))} />);
    expect(screen.getAllByText('Map(1) {"a" => 1}')).toHaveLength(2);
    unmount();
    const empty = render(<StoryDossier dossier={dossier(new Map())} />);
    expect(screen.getAllByText('Map(0) {}')).toHaveLength(2);
    empty.unmount();
    const set = render(<StoryDossier dossier={dossier(new Set([1, 2]))} />);
    expect(screen.getAllByText('Set(2) {1, 2}')).toHaveLength(2);
    set.unmount();
    render(<StoryDossier dossier={dossier(new Set())} />);
    expect(screen.getAllByText('Set(0) {}')).toHaveLength(2);
  });

  it('prints a Map nested in an object, a nested NaN, an undefined list member, and a RegExp readably', () => {
    render(<StoryDossier dossier={dossier({ lookup: new Map([[1, 'one']]), ratio: NaN, list: [1, undefined], re: /a+/g })} />);
    expect(screen.getAllByText('{"lookup":Map(1) {1 => "one"},"ratio":NaN,"list":[1,undefined],"re":/a+/g}')).toHaveLength(2);
  });
});

it('prints binary values with their types and contents', () => {
  const bytes = Uint8Array.of(1, 2, 3, 4);
  render(<StoryDossier dossier={dossier([bytes.buffer, new DataView(bytes.buffer, 1, 2), new Int16Array([-2, 3]), new Date(NaN)])} />);
  expect(screen.getAllByText('[ArrayBuffer(4) [1, 2, 3, 4],DataView(2) [2, 3],Int16Array(2) [-2, 3],Invalid Date]')).toHaveLength(2);
});
