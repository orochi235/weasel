import { render } from '@testing-library/react';
import type { ToolRailItem } from '@weasel-js/ui/components/ToolRail';
import { describe, expect, it, vi } from 'vitest';
import { icon } from '../../icons.gen';
import type { RegionContribution, ToolSlotContext } from '../types';
import { PaletteRegion } from './PaletteRegion';

// The rail draws a shortcut only in a tooltip, so read what the region hands it.
const seen = vi.hoisted(() => ({ items: [] as readonly ToolRailItem[] }));
vi.mock('@weasel-js/ui/components/ToolRail', async (load) => ({
  ...(await load<object>()),
  ToolRail: ({ items }: { items: readonly ToolRailItem[] }) => {
    seen.items = items;
    return null;
  },
}));

const Glyph = icon('ui:add');
const shortcutOf = (id: string) =>
  (seen.items.find((i) => i.id === id) as { shortcut?: unknown } | undefined)?.shortcut;

describe('a palette tool’s shortcut', () => {
  const contributions: RegionContribution<ToolSlotContext>[] = [
    { id: 'pen', region: 'palette', item: { icon: Glyph, label: 'Pen', shortcut: { key: 'p' } } },
    { id: 'hand', region: 'palette', item: { icon: Glyph, label: 'Hand', shortcut: { key: 'h' } } },
    {
      id: 'lasso',
      region: 'palette',
      item: { icon: Glyph, label: 'Lasso', shortcut: { key: 'l' } },
    },
    {
      id: 'zoom',
      region: 'palette',
      item: { icon: Glyph, label: 'Zoom', shortcut: { key: 'z' }, onActivate: () => {} },
    },
  ];

  it('is the live key the slot reports, else the declared one, and none for an empty list', () => {
    const ctx: ToolSlotContext = {
      activeToolId: null,
      setActiveTool: () => {},
      toolShortcuts: { pen: [{ key: 'b' }, { key: 'n' }], lasso: [], zoom: [{ key: 'q' }] },
    };
    render(<PaletteRegion contributions={contributions} ctx={ctx} />);
    expect(shortcutOf('pen')).toEqual({ key: 'b' });
    expect(shortcutOf('hand')).toEqual({ key: 'h' });
    expect(shortcutOf('lasso')).toBeUndefined();
    // A command is not a tool: the tool slot's keys are not its own.
    expect(shortcutOf('zoom')).toEqual({ key: 'z' });
  });

  it('reads an inherited name as no entry', () => {
    const ctx: ToolSlotContext = { activeToolId: null, setActiveTool: () => {}, toolShortcuts: {} };
    render(
      <PaletteRegion
        contributions={[
          {
            id: 'toString',
            region: 'palette',
            item: { icon: Glyph, label: 'T', shortcut: { key: 't' } },
          },
        ]}
        ctx={ctx}
      />,
    );
    expect(shortcutOf('toString')).toEqual({ key: 't' });
  });
});
