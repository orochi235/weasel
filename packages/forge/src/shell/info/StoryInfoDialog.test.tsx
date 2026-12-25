import { type Instrument, LabContextProvider, type LabContextValue } from '@weasel-js/labkit';
import { f } from '@weasel-js/labkit/config';
import { screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it, vi } from 'vitest';
import type { IndexEntry } from '../../story/types';
import { StoryInfoDialog } from './StoryInfoDialog';

const entry: IndexEntry = { id: 'x--a', title: 'X', name: 'A', exportName: 'A', file: '/x.stories.tsx' };

describe('StoryInfoDialog', () => {
  it('neither subscribes to the answers nor resolves the schema while closed', () => {
    const resolve = vi.fn(() => 5);
    const subscribe = vi.fn(() => () => {});
    const instrument: Instrument<unknown, unknown> = {
      name: entry.id,
      config: f.schema({ gap: f.number(1).auto(resolve) }) as unknown as Instrument<unknown, unknown>['config'],
      answers: { subscribe, version: () => 0 } as unknown as Instrument<unknown, unknown>['answers'],
      initialState: () => null,
      render: () => null,
    };
    const lab = {
      focusedTrialId: 't1',
      trials: [{ id: 't1', instrumentName: entry.id, config: { gap: 1 }, auto: ['gap'] }],
      instruments: [instrument],
    } as unknown as LabContextValue;
    const tree = (open: boolean) => (
      <LabContextProvider value={lab}>
        <StoryInfoDialog index={[entry]} isReady={() => true} open={open} onOpenChange={() => {}} />
      </LabContextProvider>
    );
    const view = renderWithIcons(tree(false));
    expect(subscribe).not.toHaveBeenCalled();
    expect(resolve).not.toHaveBeenCalled();
    view.rerender(tree(true));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(subscribe).toHaveBeenCalled();
    expect(resolve).toHaveBeenCalled();
    subscribe.mockClear();
    resolve.mockClear();
    view.rerender(tree(false));
    view.rerender(tree(false));
    expect(resolve).not.toHaveBeenCalled();
    view.unmount();
  });
});
