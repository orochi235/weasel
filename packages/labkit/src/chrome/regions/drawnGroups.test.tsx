import { screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { icon } from '../../icons.gen';
import type { TrialChromeContext, TrialContribution, TrialRegion } from '../types';
import { drawnGroups, drawsNothing, groupsOf } from './groupsOf';
import { PaletteRegion } from './PaletteRegion';
import { SidebarRegion } from './SidebarRegion';
import { StatusRegion } from './StatusRegion';
import { TitleBarRegion } from './TitleBarRegion';
import { ToolbarRegion } from './ToolbarRegion';
import { ViewportRegion } from './ViewportRegion';

const Glyph = icon('ui:add');
const ctx = {
  trialId: 't1',
  activeToolId: null,
  setActiveTool: () => {},
  undockedPanels: [],
  collapsedSections: {},
  setSectionCollapsed: () => {},
  undockPanel: () => {},
  dockPanel: () => {},
} as unknown as TrialChromeContext;

const command = { icon: Glyph, label: 'Go', onActivate: () => {} };
const itemFor: Record<TrialRegion, unknown> = {
  titlebar: command,
  toolbar: command,
  palette: command,
  viewport: command,
  sidebar: { title: 'Go', body: <p>body</p> },
  status: { text: 'Go' },
};

const regions: [TrialRegion, (cs: TrialContribution[]) => ReactNode][] = [
  ['titlebar', (cs) => <TitleBarRegion placement="lead" contributions={cs} ctx={ctx} />],
  ['toolbar', (cs) => <ToolbarRegion contributions={cs} ctx={ctx} />],
  ['palette', (cs) => <PaletteRegion contributions={cs} ctx={ctx} />],
  ['viewport', (cs) => <ViewportRegion contributions={cs} ctx={ctx} />],
  ['sidebar', (cs) => <SidebarRegion contributions={cs} ctx={ctx} />],
  ['status', (cs) => <StatusRegion contributions={cs} ctx={ctx} />],
];

const nothings: [string, ReactNode][] = [
  ['null', null],
  ['undefined', undefined],
  ['true', true],
  ['false', false],
  ["''", ''],
  ['an array of those', [null, false, '', [true, undefined]]],
];

const hidden = (region: TrialRegion, body: ReactNode, over: object = {}): TrialContribution =>
  ({ id: 'hidden', region, render: () => body, ...over }) as TrialContribution;
const shown = (region: TrialRegion, over: object = {}): TrialContribution =>
  ({ id: 'shown', region, item: itemFor[region], ...over }) as TrialContribution;

describe('drawsNothing', () => {
  it.each(nothings)('is true for %s', (_, node) => expect(drawsNothing(node)).toBe(true));
  it.each<[string, ReactNode]>([
    ['0', 0],
    ['text', 'x'],
    ['an element', <span key="s" />],
    ['an array holding one', [null, 'x']],
  ])('is false for %s', (_, node) => expect(drawsNothing(node)).toBe(false));
});

describe('drawnGroups', () => {
  it('calls each render once, and keeps a group in its place while one member hides', () => {
    let calls = 0;
    const cs = [
      {
        id: 'a',
        region: 'toolbar',
        group: 'g',
        render: () => {
          calls++;
          return null;
        },
      },
      { id: 'b', region: 'toolbar', item: {} },
      { id: 'c', region: 'toolbar', group: 'g', item: {} },
      { id: 'd', region: 'toolbar' },
    ];
    const drawn = drawnGroups(groupsOf(cs), ctx);
    expect(calls).toBe(1);
    expect(drawn.map((g) => [g.key, g.entries.map((e) => e.contribution.id)])).toEqual([
      ['g', ['c']],
      ['b', ['b']],
    ]);
  });
});

describe.each(regions)('the %s region', (region, draw) => {
  it.each(nothings)('draws nothing for a sole render returning %s', (_, body) => {
    const { container } = renderWithIcons(draw([hidden(region, body)]));
    expect(container).toBeEmptyDOMElement();
  });

  it('draws nothing for a sole hidden end render', () => {
    const { container } = renderWithIcons(draw([hidden(region, null, { end: true })]));
    expect(container).toBeEmptyDOMElement();
  });

  it.each(nothings)('adds no element beside one that draws, for a render returning %s', (_, body) => {
    const alone = renderWithIcons(draw([shown(region)]));
    const count = alone.container.querySelectorAll('*').length;
    alone.unmount();
    const { container } = renderWithIcons(draw([shown(region), hidden(region, body)]));
    expect(count).toBeGreaterThan(0);
    expect(container.querySelectorAll('*')).toHaveLength(count);
  });
});

describe('a hidden end render', () => {
  it('adds no toolbar group or spacer', () => {
    const { container } = renderWithIcons(
      <ToolbarRegion
        contributions={[shown('toolbar'), hidden('toolbar', false, { end: true })]}
        ctx={ctx}
      />,
    );
    expect(screen.getAllByRole('group')).toHaveLength(1);
    expect(container.querySelector('[data-bar-spacer]')).toBeNull();
  });

  it('adds no status cell or spacer', () => {
    const { container } = renderWithIcons(
      <StatusRegion
        contributions={[shown('status'), hidden('status', true, { end: true })]}
        ctx={ctx}
      />,
    );
    expect(container.querySelector('[data-bar-spacer]')).toBeNull();
    const bar = container.querySelector('footer') as HTMLElement;
    expect([...bar.children].map((el) => el.textContent)).toEqual(['Go']);
  });

  it('opens no title-bar actions span', () => {
    const { container } = renderWithIcons(
      <TitleBarRegion
        contributions={[shown('titlebar'), hidden('titlebar', '', { end: true })]}
        ctx={ctx}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('leaves no empty span among the title bar’s lead controls', () => {
    const { container } = renderWithIcons(
      <TitleBarRegion
        placement="lead"
        contributions={[shown('titlebar'), hidden('titlebar', null)]}
        ctx={ctx}
      />,
    );
    expect(container.querySelector('.lk-trial__titlebar-lead')?.children).toHaveLength(1);
  });
});
