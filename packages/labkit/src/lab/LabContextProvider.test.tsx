import { act } from '@testing-library/react';
import { renderSettled } from '@weasel-js/react/testing/renderSettled';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it } from 'vitest';
import type { Instrument } from '../instrument/types';
import { Lab } from './Lab';
import {
  type LabCommands,
  type LabContextValue,
  useLabCommands,
  useLabContext,
} from './LabContext';
import { LabContextProvider } from './LabContextProvider';

const Stub: Instrument<{ n: number }> = {
  name: 'Stub',
  initialState: () => ({ n: 0 }),
  render: () => null,
};

describe('<LabContextProvider>', () => {
  it('gives both hooks the inner lab when nested in a <Lab>', async () => {
    const inner = {
      instruments: [],
      trials: [],
      focusedTrialId: 'inner',
    } as unknown as LabContextValue;
    const seen: { lab?: LabContextValue; commands?: LabCommands } = {};
    function Read() {
      seen.lab = useLabContext();
      seen.commands = useLabCommands();
      return null;
    }
    await renderSettled(
      <Lab instruments={[Stub]}>
        <LabContextProvider value={inner}>
          <Read />
        </LabContextProvider>
      </Lab>,
      { wrapper: withIcons },
    );
    expect(seen.lab).toBe(inner);
    expect(seen.commands).toMatchObject({ focusedTrialId: 'inner' });
    expect(seen.commands).not.toHaveProperty('trials');
  });

  it('derives the mode from the current lab value', async () => {
    const light = { trials: [], mode: 'light' } as unknown as LabContextValue;
    const seen: string[] = [];
    function Read() {
      seen.push(useLabContext().mode, useLabCommands().mode);
      return null;
    }
    const tree = (value: LabContextValue) => (
      <LabContextProvider value={value}>
        <Read />
      </LabContextProvider>
    );
    const { rerender } = await renderSettled(tree(light));
    await act(async () => rerender(tree({ ...light, mode: 'dark' })));
    expect(seen.slice(-2)).toEqual(['dark', 'dark']);
  });

  it("leaves a useLabCommands reader alone when a trial's record changes", async () => {
    let commandReads = 0;
    let lab: LabContextValue | null = null;
    function Commands() {
      useLabCommands();
      commandReads += 1;
      return null;
    }
    function Grab() {
      lab = useLabContext();
      return null;
    }
    await renderSettled(
      <Lab instruments={[Stub]}>
        <Commands />
        <Grab />
      </Lab>,
      { wrapper: withIcons },
    );
    const id = (lab as LabContextValue | null)?.trials[0]?.id as string;
    expect(id).toBeDefined();
    const before = commandReads;
    await act(async () => lab?.resetTrial(id));
    expect(commandReads).toBe(before);
  });
});
