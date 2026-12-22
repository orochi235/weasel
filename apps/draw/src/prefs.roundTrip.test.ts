import type { KIT_TOOL_IDS } from '@weasel-js/editing';
import type { ToolbarLayout } from '@weasel-js/ui/components/ToolbarDock';
import { describe, expect, it } from 'vitest';
import { prefsRoundTrip } from '@shared/prefsRoundTrip';
import { openDrawPrefs, PREFS } from './prefs';
import type { SurfacesValue } from './surfaces/types';

const samples = {
  'tools.lastTool': 'rect' satisfies (typeof KIT_TOOL_IDS)[number],
  'ui.toolbars': {
    docks: { strip: [['arrange', 'pathfinder'], ['path', 'loupe']] },
    floating: { colors: { x: 24, y: 32, anchor: null, orientation: 'horizontal' } },
    atEnd: ['loupe'],
  } satisfies ToolbarLayout,
  'ui.surfaces': { layers: { hidden: true } } satisfies SurfacesValue,
};

describe("draw's prefs", () => {
  it('keep a value at every leaf through storage and a reopen', async () => {
    const { sent, read } = await prefsRoundTrip(PREFS, openDrawPrefs, samples);
    expect(read).toEqual(sent);
  });
});
