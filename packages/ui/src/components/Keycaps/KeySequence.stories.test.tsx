import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { inferKeycapKind } from './Keycap';
import meta, { CustomSeparator, FromShortcut } from './KeySequence.stories';
import { relabel } from './keycapLegends.story';

type Story = typeof FromShortcut;
type Args = NonNullable<Story['args']>;

function legendsOf(story: Story, args: Args): string[] {
  const draw = story.render ?? meta.render!;
  const { container } = render(<>{draw({ ...meta.args, ...story.args, ...args } as never, {} as never)}</>);
  return [...container.querySelectorAll('kbd')].map((k) => k.textContent ?? '');
}

describe('KeySequence stories', () => {
  it('describes the platform control by the legend it renders', () => {
    expect(meta.argTypes?.platform?.description).toContain(`⌘ → ${relabel('⌘', 'windows', 'auto').label} on Windows`);
  });

  it('spells FromShortcut\'s whole shortcut for the platform and legend controls', () => {
    expect(legendsOf(FromShortcut, { platform: 'macos', legend: 'text' }).slice(0, 2)).toEqual(['Cmd', 'Shift']);
    expect(legendsOf(FromShortcut, { platform: 'windows', legend: 'text' })[0]).toBe('Ctrl');
  });

  it('names a relabeled key as its platform does', () => {
    const { container } = renderWithIcons(
      <>{meta.render!({ ...meta.args, keys: [{ label: '⌘' }, { label: '↵' }], platform: 'windows', legend: 'symbol' } as never, {} as never)}</>,
    );
    expect(container.querySelectorAll('kbd')[1]!.querySelector('svg')?.getAttribute('aria-label')).toBe('Enter');
  });

  it('shows CustomSeparator\'s separator between keys pressed one after another, not inside a chord', () => {
    const kinds = CustomSeparator.args?.keys?.map((k) => inferKeycapKind(k.label)) ?? [];
    expect(kinds.length).toBeGreaterThan(1);
    expect(kinds).not.toContain('modifier');
  });
});
