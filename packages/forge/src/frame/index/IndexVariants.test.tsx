import { render, screen, within } from '@testing-library/react';
import { f } from '@weasel-js/labkit/config';
import { describe, expect, it, vi } from 'vitest';
import { loadCsfModule } from '../../csf/loadCsfModule';
import type { StoryGlobals } from '../../protocol/messages';
import { meta, story } from '../../story/define';
import { loadNativeModule } from '../../story/native';
import type { IndexRender, LoadedStory } from '../../story/types';
import { type IndexEnv, IndexPage } from './IndexPage';

const envOf = (stories: readonly LoadedStory[], globals: StoryGlobals = {}, over: Partial<IndexEnv> = {}): IndexEnv => ({
  title: 'ui/Chip', stories, descriptions: {}, globals, decorators: [], open: () => {}, onError: () => {}, ...over,
});

const variantsOnly: IndexRender = ({ stories, Variants }) => stories.map((s) => <Variants key={s.id} story={s} />);

describe('a control shown by a global', () => {
  const load = (globals?: StoryGlobals) =>
    loadCsfModule(
      {
        default: { title: 'ui/Chip', args: { glow: false }, argTypes: { glow: { control: 'boolean', if: { global: 'theme', eq: 'dark' } } } },
        Basic: { render: () => 'chip', ...(globals ? { globals } : {}) },
      },
      'ui/Chip',
    );
  const row = (within_: { queryByRole: typeof screen.queryByRole } = screen) => within_.queryByRole('region', { name: 'Basic: Glow' });

  it.each([['the generated page', null], ['Variants', variantsOnly]] as const)('gets its row on %s while the toolbar sets that global', (_, custom) => {
    const stories = load();
    const { rerender } = render(<IndexPage env={envOf(stories, { theme: 'light' })} render={custom} />);
    expect(row()).toBeNull();
    rerender(<IndexPage env={envOf(stories, { theme: 'dark' })} render={custom} />);
    expect(row()).toBeTruthy();
    rerender(<IndexPage env={envOf(stories, { theme: 'light' })} render={custom} />);
    expect(row()).toBeNull();
  });

  it("reads the story's own globals over the toolbar's", () => {
    render(<IndexPage env={envOf(load({ theme: 'dark' }), { theme: 'light' })} render={null} />);
    expect(row()).toBeTruthy();
  });

  it('answers each of two pages by its own globals', () => {
    const stories = load();
    const { container } = render(
      <>
        <div><IndexPage env={envOf(stories, { theme: 'dark' })} render={null} /></div>
        <div><IndexPage env={envOf(stories, { theme: 'light' })} render={null} /></div>
      </>,
    );
    const [dark, light] = [...container.children] as [HTMLElement, HTMLElement];
    expect(row(within(dark))).toBeTruthy();
    expect(row(within(light))).toBeNull();
  });
});

describe('a story whose controls cannot be read', () => {
  it('shows its error in its own section and leaves the rest of the page', () => {
    const stories = loadNativeModule(
      {
        default: meta({ title: 'ui/Chip' }),
        Broken: story({
          config: f.schema({
            dense: f.boolean(false).showIf(() => {
              throw new Error('no answer');
            }),
          }),
          render: () => <p>broken specimen</p>,
        }),
        Fine: story({ config: f.schema({ dense: f.boolean(false) }), render: () => <p>fine specimen</p> }),
      },
      'ui/Chip',
    );
    const onError = vi.fn();
    render(<IndexPage env={envOf(stories, {}, { onError })} render={null} />);
    const broken = within(screen.getByRole('region', { name: 'Broken' }));
    expect(broken.getByText('no answer')).toBeTruthy();
    expect(broken.getByText('broken specimen')).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Fine: Dense' })).toBeTruthy();
    expect(onError).toHaveBeenCalledTimes(1);
  });
});
