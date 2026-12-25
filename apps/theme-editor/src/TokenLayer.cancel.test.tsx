import { act, cleanup, render } from '@testing-library/react';
import type { AxisChoice, ThemeDefinition } from '@weasel-js/theme';
import { derive, mergeChain, type Lookup } from '@weasel-js/theme/engine';
import type { TokenPanelProps } from '@weasel-js/ui/components/TokenPanel';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LayerId } from './theme/model';
import { lookupOf } from './theme/fixtures';
import { TokenLayer } from './TokenLayer';
import { useLabHistory, type LabHistory } from './useLabHistory';

// The panel's drag needs real layout; this stands in for it and hands the test the callbacks TokenLayer gives it.
const panel = vi.hoisted(() => ({ props: null as TokenPanelProps | null }));
vi.mock('@weasel-js/ui/components/TokenPanel', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/ui/components/TokenPanel')>()),
  TokenPanel: (props: TokenPanelProps) => {
    panel.props = props;
    return null;
  },
}));

const selection: AxisChoice = { mode: 'dark' };

function Host({ start, layer, lookup, out }: { start: ThemeDefinition; layer: LayerId; lookup: Lookup; out: { current: LabHistory<ThemeDefinition> | null } }) {
  const history = useLabHistory(start);
  out.current = history;
  const draft = history.state;
  return (
    <TokenLayer
      layer={layer}
      draft={draft}
      result={derive(draft, selection, lookup)}
      merged={mergeChain(draft, lookup)}
      selection={selection}
      highlight={[]}
      onChange={history.update}
      onInput={history.input}
      onCancelInput={history.cancelInput}
    />
  );
}

/** Drag `name` through two values, then press Escape: the panel previews the start again and cancels. */
function cancelDrag(start: ThemeDefinition, layer: LayerId, name: string, startText: string, lookup: Lookup) {
  const out: { current: LabHistory<ThemeDefinition> | null } = { current: null };
  render(<Host start={start} layer={layer} lookup={lookup} out={out} />);
  for (const value of ['13px', '14px']) act(() => panel.props!.onInput!([{ name, value }]));
  expect(out.current!.state).not.toEqual(start);
  act(() => panel.props!.onInput!([{ name, value: startText }]));
  act(() => panel.props!.onCancel!());
  return out.current!;
}

describe('<TokenLayer> a drag cancelled with Escape', () => {
  afterEach(cleanup);

  it('leaves a generated token unpinned, and no step', () => {
    const def: ThemeDefinition = { name: 'gen', components: { 'tb-height': { value: '12px', type: 'dimension' } } };
    const lookup = lookupOf(def);
    const after = cancelDrag(def, 'components', 'tb-height', '12px', lookup);
    expect(after.state).toEqual(def);
    expect(after.canUndo).toBe(false);
  });

  it("leaves an inherited pin the parent's, and no step", () => {
    const parent = { name: 'tiny', extends: 'weasel', pins: { 'radius-x': { value: '12px', type: 'dimension' } } } as ThemeDefinition;
    const child = { name: 'kid', extends: 'tiny' } as ThemeDefinition;
    const lookup = lookupOf(parent, child);
    const after = cancelDrag(child, 'pins', 'radius-x', '12px', lookup);
    expect(after.state).toEqual(child);
    expect(after.canUndo).toBe(false);
  });

  it('leaves a seed as it was, and no step', () => {
    const def = { name: 'seeded', seeds: { unit: '12px' } } as ThemeDefinition;
    const lookup = lookupOf(def);
    const after = cancelDrag(def, 'seeds', 'seeds.unit', '12px', lookup);
    expect(after.state).toEqual(def);
    expect(after.canUndo).toBe(false);
  });

  it('commits one step when the drag ends', () => {
    const def = { name: 'seeded', seeds: { unit: '12px' } } as ThemeDefinition;
    const out: { current: LabHistory<ThemeDefinition> | null } = { current: null };
    render(<Host start={def} layer="seeds" lookup={lookupOf(def)} out={out} />);
    for (const value of ['13px', '14px']) act(() => panel.props!.onInput!([{ name: 'seeds.unit', value }]));
    expect(out.current!.committed).toEqual(def);
    act(() => panel.props!.onChange([{ name: 'seeds.unit', value: '14px' }]));
    expect(out.current!.state.seeds).toEqual({ unit: '14px' });
    act(() => out.current!.undo());
    expect(out.current!.state).toEqual(def);
    expect(out.current!.canUndo).toBe(false);
  });
});
