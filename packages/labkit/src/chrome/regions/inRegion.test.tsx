import { screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it } from 'vitest';
import { icon } from '../../icons.gen';
import type { TrialChromeContext, TrialContribution } from '../types';
import { PaletteRegion } from './PaletteRegion';
import { SidebarPanes } from './SidebarPanes';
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
} as unknown as TrialChromeContext;

// One list every region is handed whole, as an app mounting the exported regions may pass it.
const mixed: TrialContribution[] = [
  { id: 'counter', region: 'status', render: () => <b>counter</b> },
  { id: 'aside', region: 'sidebar', group: 'g', end: true, render: () => <b>aside</b> },
  {
    id: 'share',
    region: 'titlebar',
    group: 'g',
    item: { icon: Glyph, label: 'Share', onActivate: () => {} },
  },
];

describe('a region handed contributions addressed elsewhere', () => {
  it.each([
    ['toolbar', () => <ToolbarRegion contributions={mixed} ctx={ctx} />],
    ['viewport', () => <ViewportRegion contributions={mixed} ctx={ctx} />],
    ['title bar', () => <TitleBarRegion contributions={mixed} ctx={ctx} />],
    ['palette', () => <PaletteRegion contributions={mixed} ctx={ctx} />],
    ['sidebar', () => <SidebarRegion contributions={mixed} ctx={ctx} />],
    [
      'sidebar panes',
      () => <SidebarPanes contributions={mixed} ctx={ctx} viewport={{ w: 200, h: 400 }} />,
    ],
  ])('the %s draws none of another region’s rendered contributions', (_, mount) => {
    renderWithIcons(mount());
    expect(screen.queryByText('counter')).toBeNull();
  });

  it('the status bar draws its own rendered contribution', () => {
    renderWithIcons(<StatusRegion contributions={mixed} ctx={ctx} />);
    expect(screen.getByText('counter')).toBeInTheDocument();
    expect(screen.queryByText('aside')).toBeNull();
  });

  it('a title-bar action keeps to its lead end when another region’s contribution in its group asks for the far end', () => {
    renderWithIcons(<TitleBarRegion placement="lead" contributions={mixed} ctx={ctx} />);
    expect(screen.getByRole('button', { name: 'Share' })).toBeInTheDocument();
  });
});
