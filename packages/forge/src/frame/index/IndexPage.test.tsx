import { fireEvent, render, screen, within } from '@testing-library/react';
import { f } from '@weasel-js/labkit/config';
import { describe, expect, it, vi } from 'vitest';
import { meta, story } from '../../story/define';
import { loadNativeModule } from '../../story/native';
import type { ComponentNode } from '../../story/types';
import { runAxe } from '../a11y';
import { type IndexEnv, IndexPage } from './IndexPage';

const stories = loadNativeModule(
  { default: meta({ title: 'ui/Dialog' }), Basic: story({ render: () => <p>dialog</p> }) },
  'ui/Dialog',
);

const envOf = (over: Partial<IndexEnv> = {}): IndexEnv => ({
  title: 'ui/Dialog',
  stories,
  descriptions: {},
  globals: {},
  decorators: [],
  open: vi.fn(),
  onError: vi.fn(),
  ...over,
});

const DEPS: ComponentNode = { source: 'ui/Dialog/Dialog.tsx', uses: ['ui/Badge', 'ui/Foundations/Button'], usedBy: [] };

describe('IndexPage', () => {
  it('says when the component was created and last changed, each with the release that shipped it', () => {
    const history = {
      created: '2026-06-01T10:00:00Z',
      modified: '2026-10-01T10:00:00Z',
      introduced: '0.4.0',
      modifiedIn: '0.5.0',
    };
    const { rerender } = render(<IndexPage env={envOf({ dependencies: { ...DEPS, history } })} render={null} />);
    const list = screen.getByLabelText('History');
    expect(within(list).queryByText('Since')).toBeNull();
    const value = (label: string) => within(list).getByText(label).nextElementSibling;
    expect(value('Created')).toHaveTextContent(/^Jun 1, 2026 \(0\.4\.0\)$/);
    expect(value('Modified')).toHaveTextContent(/^Oct 1, 2026 \(0\.5\.0\)$/);
    expect([...list.querySelectorAll('time')].map((time) => time.dateTime)).toEqual([history.created, history.modified]);

    rerender(
      <IndexPage env={envOf({ dependencies: { ...DEPS, history: { ...history, modifiedIn: null } } })} render={null} />,
    );
    expect(within(screen.getByLabelText('History')).getByText('Modified').nextElementSibling).toHaveTextContent(
      /\(unreleased\)$/,
    );

    rerender(<IndexPage env={envOf({ dependencies: DEPS })} render={null} />);
    expect(screen.queryByLabelText('History')).toBeNull();
  });

  it('lists what the component uses and what uses it, each linking to that component’s index page', () => {
    const env = envOf({ dependencies: { ...DEPS, usedBy: ['draw/CommandBar'] } });
    render(<IndexPage env={env} render={null} />);
    const uses = screen.getByRole('list', { name: 'Uses' });
    const links = within(uses).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual(['ui/Badge', 'ui/Foundations/Button']);
    expect(links[1]?.getAttribute('href')).toBe('#/ui-foundations-button:index');
    fireEvent.click(links[1] as HTMLElement);
    expect(env.open).toHaveBeenCalledWith('ui-foundations-button:index');
    const usedBy = screen.getByRole('list', { name: 'Used by' });
    expect(within(usedBy).getByRole('link').textContent).toBe('draw/CommandBar');
  });

  it('links a component whose meta names an id to the page made from it', () => {
    const pages = new Map([['ui/Badge', 'badge:index']]);
    render(<IndexPage env={envOf({ dependencies: DEPS, pages })} render={null} />);
    const [badge] = within(screen.getByRole('list', { name: 'Uses' })).getAllByRole('link');
    expect(badge?.getAttribute('href')).toBe('#/badge:index');
  });

  it('links each story’s title to the story, with no separate button', () => {
    const env = envOf();
    render(<IndexPage env={env} render={null} />);
    const section = screen.getByRole('region', { name: 'Basic' });
    const link = within(within(section).getByRole('heading', { name: 'Basic' })).getByRole('link', { name: 'Basic' });
    expect(link.getAttribute('href')).toBe('#/ui-dialog--basic');
    expect(within(section).queryByRole('button')).toBeNull();
    fireEvent.click(link, { metaKey: true });
    expect(env.open).not.toHaveBeenCalled();
    fireEvent.click(link);
    expect(env.open).toHaveBeenCalledWith('ui-dialog--basic');
  });

  it('draws the component’s and each story’s description as inline markdown', () => {
    render(
      <IndexPage
        env={envOf({ description: 'A *modal* surface.', descriptions: { 'ui-dialog--basic': 'Opens on `open`.' } })}
        render={null}
      />,
    );
    expect(document.querySelector('.fg-index__description em')?.textContent).toBe('modal');
    const section = screen.getByRole('region', { name: 'Basic' });
    expect(section.querySelector('.fg-index-story__description code')?.textContent).toBe('open');
  });

  it('says when a list is empty', () => {
    render(<IndexPage env={envOf({ dependencies: DEPS })} render={null} />);
    expect(screen.getByText('No listed component uses it.')).toBeTruthy();
  });

  it('says why a component with no source file lists nothing', () => {
    render(<IndexPage env={envOf({ dependencies: { source: null, uses: [], usedBy: [] } })} render={null} />);
    expect(screen.getByText(/no source file/i)).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Uses' })).toBeNull();
  });

  it('labels a gallery and lists no dependencies on it', () => {
    render(<IndexPage env={envOf({ gallery: true, dependencies: DEPS })} render={null} />);
    expect(screen.getByText('Gallery')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Uses' })).toBeNull();
  });

  it('labels a story tagged as a gallery on its own', () => {
    render(<IndexPage env={envOf({ galleries: ['ui-dialog--basic'] })} render={null} />);
    const section = screen.getByRole('region', { name: 'Basic' });
    expect(within(section).getByText('Gallery')).toBeTruthy();
  });

  it('links a lab story and marks it, embedding no example and leaving the variants to the next story', () => {
    const config = f.schema({ dense: f.boolean(false) });
    const withLab = loadNativeModule(
      {
        default: meta({ title: 'ui/Arc' }),
        Screen: story({ config, render: () => <p>whole screen</p> }),
        Plain: story({ config, render: () => <p>specimen</p> }),
      },
      'ui/Arc',
    );
    const [lab, plain] = withLab;
    render(<IndexPage env={envOf({ title: 'ui/Arc', stories: withLab, labs: [lab?.id ?? ''] })} render={null} />);
    const labSection = screen.getByRole('region', { name: 'Screen' });
    expect(within(labSection).getByRole('link', { name: 'Screen' }).getAttribute('href')).toBe(`#/${lab?.id}`);
    expect(within(labSection).getByText('Lab')).toBeTruthy();
    expect(labSection.querySelector('.fg-index-cell')).toBeNull();
    expect(within(labSection).queryByRole('region', { name: /Dense$/ })).toBeNull();
    const plainSection = screen.getByRole('region', { name: plain?.name ?? '' });
    expect(within(plainSection).queryByText('Lab')).toBeNull();
    expect(plainSection.querySelector('.fg-index-story__main > .fg-index-cell')).not.toBeNull();
    expect(within(plainSection).getByRole('region', { name: `${plain?.name}: Dense` })).toBeTruthy();
  });

  describe('for a story that needs a document of its own', () => {
    const config = f.schema({ dense: f.boolean(false) });
    const [apart, plain] = loadNativeModule(
      {
        default: meta({ title: 'ui/Menu' }),
        Edge: story({ config, isolate: 'opens against the window edge', render: () => <p>edge specimen</p> }),
        Plain: story({ config, render: () => <p>specimen</p> }),
      },
      'ui/Menu',
    );
    const env = () => envOf({ title: 'ui/Menu', stories: [apart!, plain!] });

    it('gives its reason and a link in place of the specimen, leaving the variants to the next story', async () => {
      const own = env();
      render(<IndexPage env={own} render={null} />);
      expect((await screen.findAllByText('specimen')).length).toBe(3);
      expect(screen.queryByText('edge specimen')).toBeNull();
      const section = within(screen.getByRole('region', { name: 'Edge' }));
      expect(section.getByText(/opens against the window edge/)).toBeTruthy();
      expect(section.queryByRole('region', { name: 'Edge: Dense' })).toBeNull();
      fireEvent.click(section.getByRole('link', { name: 'Open Edge' }));
      expect(own.open).toHaveBeenCalledWith('ui-menu--edge');
    });

    it("does the same in a custom page's Story and Variants", () => {
      const { container } = render(
        <IndexPage
          env={env()}
          render={({ stories: [first], Story, Variants }) => (
            <>
              <Story story={first!} label="At the edge" />
              <Variants story={first!} />
            </>
          )}
        />,
      );
      expect(screen.getAllByRole('link', { name: 'Open Edge' })).toHaveLength(2);
      expect(screen.getByText('At the edge')).toBeTruthy();
      expect(container.querySelector('.fg-index-cell__stage')).toBeNull();
    });

    it('does so in Variants for a story with no variants to show', () => {
      const [bare] = loadNativeModule(
        { default: meta({ title: 'ui/Menu' }), Bare: story({ isolate: 'scrolls the window', render: () => <p>bare</p> }) },
        'ui/Menu',
      );
      render(<IndexPage env={envOf({ stories: [bare!] })} render={({ Variants }) => <Variants story={bare!} />} />);
      expect(screen.getByText(/scrolls the window/)).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Open Bare' })).toBeTruthy();
    });
  });

  it("links to a lab story rather than embed it in a custom page's Story and Variants", () => {
    const [lab] = loadNativeModule(
      {
        default: meta({ title: 'ui/Bar' }),
        Screen: story({ layout: 'fullscreen', config: f.schema({ dense: f.boolean(false) }), render: () => <p>whole screen</p> }),
      },
      'ui/Bar',
    );
    render(
      <IndexPage
        env={envOf({ stories: [lab!], labs: [lab!.id] })}
        render={({ Story, Variants }) => (
          <>
            <Story story={lab!} />
            <Variants story={lab!} />
          </>
        )}
      />,
    );
    expect(screen.getAllByRole('link', { name: 'Open Screen' })).toHaveLength(2);
    expect(screen.queryByText('whole screen')).toBeNull();
  });

  it('shows each story that failed to load in its place, with its error, and ahead of a custom page', () => {
    const failures = [
      { id: 'ui-dialog--early', name: 'Early', error: new Error('no early'), before: 0 },
      { id: 'ui-dialog--late', name: 'Late', error: new Error('no late'), before: 1 },
    ];
    const { container, rerender } = render(<IndexPage env={envOf({ failures })} render={null} />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Early', 'Basic', 'Late']);
    expect(within(screen.getByRole('region', { name: 'Late' })).getByText('no late')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Late' }).getAttribute('href')).toBe('#/ui-dialog--late');
    rerender(<IndexPage env={envOf({ failures })} render={({ DefaultIndex }) => <DefaultIndex />} />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Early', 'Late', 'Basic']);
    expect(container.querySelectorAll('.fg-frame__fault')).toHaveLength(2);
  });

  it('heads the path with the package as a badge, in place of a first segment naming it', () => {
    const { container, rerender } = render(<IndexPage env={envOf({ title: 'ui/Properties/Field', library: 'ui' })} render={null} />);
    const path = container.querySelector('.fg-index__path') as HTMLElement;
    expect(path.querySelector('.fg-index__library')?.textContent).toBe('ui');
    expect(path.textContent).toBe('uiProperties');
    rerender(<IndexPage env={envOf({ title: 'Primitives/Input', library: 'ui' })} render={null} />);
    expect(container.querySelector('.fg-index__path')?.textContent).toBe('uiPrimitives');
    rerender(<IndexPage env={envOf({ title: 'labkit/Specimen', library: 'labkit' })} render={null} />);
    expect(container.querySelector('.fg-index__path')?.textContent).toBe('labkit');
  });

  it('nests each variant row under its story’s heading and names it for the story, so axe finds no skipped level or twin landmark', async () => {
    const twoSets = loadNativeModule(
      {
        default: meta({ title: 'ui/Chip' }),
        Plain: story({
          config: f.schema({ variant: f.enum('a', ['a', 'b']), size: f.enum('sm', ['sm', 'md']) }),
          render: () => <p>plain</p>,
        }),
        Tinted: story({
          config: f.schema({ variant: f.enum('a', ['a', 'b']), tint: f.boolean(false) }),
          render: () => <p>tinted</p>,
        }),
      },
      'ui/Chip',
    );
    const { container } = render(<IndexPage env={envOf({ title: 'ui/Chip', stories: twoSets })} render={null} />);
    const report = await runAxe(container, { page: false });
    expect(report.violations.map((v) => v.id).filter((id) => id === 'heading-order' || id === 'landmark-unique')).toEqual([]);
    expect(screen.getByRole('region', { name: 'Plain: Variant' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Tinted: Variant' })).toBeTruthy();
  });

  it('shows no dependency section before the graph arrives', () => {
    render(<IndexPage env={envOf()} render={null} />);
    expect(screen.queryByRole('list', { name: 'Uses' })).toBeNull();
    expect(screen.queryByText(/no source file/i)).toBeNull();
  });
});
