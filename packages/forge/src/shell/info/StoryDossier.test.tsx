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
    const looped: Record<string, unknown> = { name: 'loop' };
    looped.self = looped;
    render(<StoryDossier dossier={dossier(looped)} />);
    expect(screen.getAllByText(/"name":"loop"/)).toHaveLength(2);
  });
});
