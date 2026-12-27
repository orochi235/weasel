import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ThemeDefinition } from '@weasel-js/theme';
import { useMemo } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deriveDraft } from '../theme/draft';
import { lookupOf, weasel } from '../theme/fixtures';
import { setSemantic } from '../theme/model';
import { useLabHistory, type LabHistory } from '../useLabHistory';
import { SemanticsLayer } from './SemanticsLayer';

vi.setConfig({ testTimeout: 20_000 });

const VARYING = { by: 'mode', dark: { ref: 'gray-300', type: 'color' }, light: { ref: 'gray-600', type: 'color' } } as never;

/** The layer over the editor's own history, with fg-muted's drawer open. */
async function openDrawer() {
  const out: { current: LabHistory<ThemeDefinition> | null } = { current: null };
  function Host() {
    const history = useLabHistory(setSemantic(weasel, 'fg-muted', VARYING));
    out.current = history;
    const lookup = useMemo(() => lookupOf(history.state), [history.state]);
    const derived = useMemo(() => deriveDraft(history.state, lookup, {}), [history.state, lookup]);
    return <SemanticsLayer draft={history.state} derived={derived} lookup={lookup} highlight={[]} onChange={history.update} />;
  }
  render(<Host />);
  await userEvent.click(screen.getByRole('button', { name: 'fg-muted' }));
  return {
    rule: () => out.current!.state.semantics!['fg-muted'],
    undo: () => act(() => out.current!.undo()),
    redo: () => act(() => out.current!.redo()),
    write: (rule: unknown) => act(() => out.current!.update(setSemantic(out.current!.state, 'fg-muted', rule as never), 'elsewhere')),
  };
}
const switches = () => screen.getAllByRole('checkbox', { name: 'Varies by mode' });
/** Turns the switch, long enough after the last edit to be a step of its own. */
const toggle = () => {
  const at = Date.now() + 1000;
  vi.spyOn(Date, 'now').mockReturnValue(at);
  return userEvent.click(switches()[0]!);
};

describe('<SemanticsLayer> Varies by, undone and redone', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows one switch, on, after a turn-off is undone, and the turned-off rule after a redo', async () => {
    const { rule, undo, redo } = await openDrawer();
    await toggle();
    undo();
    expect(rule()).toEqual(VARYING);
    expect(switches()).toHaveLength(1);
    expect(switches()[0]).toBeChecked();
    redo();
    expect(switches()[0]).not.toBeChecked();
    await toggle();
    expect(rule()).toEqual(VARYING);
  });

  it('restores every branch again after a restore is undone, and shows none left after it is redone', async () => {
    const { rule, undo, redo } = await openDrawer();
    await toggle();
    await toggle();
    undo();
    redo();
    expect(switches()).toHaveLength(1);
    undo();
    await toggle();
    expect(rule()).toEqual(VARYING);
  });

  it('does not bring back branches an undo discarded when the rule is made flat another way', async () => {
    const { rule, undo, write } = await openDrawer();
    await toggle();
    undo();
    const flat = { ref: 'gray-300', type: 'color' };
    write(flat);
    await toggle();
    expect(rule()).toEqual({ by: 'mode', dark: flat, light: flat });
  });
});
