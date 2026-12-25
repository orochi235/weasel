import { describe, expect, it } from 'vitest';
import type { PaletteRegionProps } from './PaletteRegion';
import type { SidebarPanesProps } from './SidebarPanes';
import type { SidebarRegionProps } from './SidebarRegion';
import type { StatusRegionProps } from './StatusRegion';
import type { ToolbarRegionProps } from './ToolbarRegion';

type RegionOf<P extends { region?: string }> = NonNullable<P['region']>;

// A renderer is asked only for regions holding the items it can draw: a status readout is no toolbar command.
describe('a region renderer’s region prop', () => {
  it('names only the regions whose items it draws', () => {
    const toolbar: RegionOf<ToolbarRegionProps>[] = ['toolbar', 'header'];
    const status: RegionOf<StatusRegionProps>[] = ['status', 'footer'];
    const sidebar: RegionOf<SidebarRegionProps>[] = ['sidebar', 'aside'];
    const panes: RegionOf<SidebarPanesProps>[] = ['sidebar', 'aside'];
    const palette: RegionOf<PaletteRegionProps>[] = ['palette'];
    // @ts-expect-error -- a status readout is not a toolbar command
    toolbar.push('status');
    // @ts-expect-error -- a toolbar command is not a readout
    status.push('toolbar');
    // @ts-expect-error -- a viewport control is not a section
    sidebar.push('viewport');
    // @ts-expect-error -- as above
    panes.push('footer');
    // @ts-expect-error -- a section is not a tool
    palette.push('sidebar');
    expect([toolbar, status, sidebar, panes, palette].map((r) => r.length)).toEqual([
      3, 3, 3, 3, 2,
    ]);
  });
});
