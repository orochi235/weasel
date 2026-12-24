import { cleanup, render, screen } from '@testing-library/react';
import type { StoryContext } from '@weasel-js/forge';
import { useThemeOptional } from '@weasel-js/theme/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import setup from './forge.frame';

vi.mock('./DevtoolsDock', () => ({ default: () => null }));
afterEach(cleanup);

describe('the labkit frame decorator', () => {
  it('themes a labkit story by the Theme and Density globals, not by labkit’s own theme', async () => {
    const title = 'labkit/Controls/Thing';
    await setup.prepare?.({ title } as never);
    const ctx = { title, globals: { theme: 'win9x', density: 'compact', mode: 'dark' } } as unknown as StoryContext;
    const decorate = setup.decorators![0]!;
    render(<>{decorate(() => <p>the story</p>, ctx)}</>);
    const themed = screen.getByText('the story').closest('[data-wzl-theme]');
    expect(themed?.getAttribute('data-wzl-theme')).toBe('win9x');
    expect(themed?.getAttribute('data-wzl-density')).toBe('compact');
    expect(themed?.getAttribute('data-wzl-mode')).toBe('dark');
    expect(screen.getByText('the story').closest('.lk-root')).not.toBeNull();
  });
});

describe('the trial theme decorator', () => {
  it('publishes the Theme, Density, and Mode globals to a story, with no element of its own', () => {
    const ctx = { title: 'ui/Foundations', globals: { theme: 'win9x', density: 'compact', mode: 'dark' } } as unknown as StoryContext;
    function Probe() {
      const t = useThemeOptional();
      return <p>{[t?.theme.name, t?.selection.mode, t?.selection.density].join(' ')}</p>;
    }
    const decorate = setup.decorators!.at(-1)!;
    const view = render(<>{decorate(() => <Probe />, ctx)}</>);
    expect(view.container.firstElementChild?.tagName).toBe('P');
    expect(screen.getByText('win9x dark compact')).toBeInTheDocument();
  });
});

describe('the theme a story reads from its context', () => {
  it.each([['ui/Foundations', 'a ui story'], ['labkit/Controls/Thing', 'a labkit story']])('names the Font global’s family under %s, %s', async (title) => {
    await setup.prepare?.({ title } as never);
    const globals = { theme: 'win9x', density: 'compact', mode: 'dark', fontFamily: 'inter', fontMono: 'jetbrains' };
    const ctx = { title, globals } as unknown as StoryContext;
    function Probe() {
      const t = useThemeOptional();
      return <p>{[t?.theme.name, t?.resolved['--wzl-font-ui'], t?.resolved['--wzl-font-mono']].join(' | ')}</p>;
    }
    const decorated = setup.decorators!.reduceRight<() => ReactNode>((story, decorate) => () => decorate(story, ctx), () => <Probe />);
    render(<>{decorated()}</>);
    expect(screen.getByText(/^win9x \| Inter\b.* \| ['"]?JetBrains Mono/)).toBeInTheDocument();
  });
});

describe('the frame config’s applyGlobals', () => {
  it('takes its theme back off a host once forge disposes the host’s target', () => {
    const root = document.createElement('div');
    document.body.append(root);
    const undos: (() => void)[] = [];
    const target = { root, scope: '#host', style: () => {}, onDispose: (undo: () => void) => undos.push(undo) };
    setup.applyGlobals!({ theme: 'win9x', density: 'compact', mode: 'dark' }, target);
    expect(root.dataset.wzlTheme).toBe('win9x');
    for (const undo of undos) undo();
    expect(root.dataset.wzlTheme).toBeUndefined();
    expect(root.dataset.wzlMode).toBeUndefined();
    root.remove();
  });
});
