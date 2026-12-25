import { act, waitFor } from '@testing-library/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it } from 'vitest';
import type { Instrument } from '../instrument/types';
import { Lab } from './Lab';
import { LabContext, type LabContextValue } from './LabContext';

const instrument = (name: string): Instrument => ({
  name,
  initialState: () => ({}),
  render: () => <div>{name}</div>,
});

let labRef: LabContextValue | null = null;
function CaptureLab() {
  return (
    <LabContext.Consumer>
      {(value) => {
        labRef = value;
        return null;
      }}
    </LabContext.Consumer>
  );
}

/** The captured lab, which the test has waited for. */
function lab(): LabContextValue {
  if (!labRef) throw new Error('no lab yet');
  return labRef;
}

describe('addTrial and swapTrial', () => {
  it('return the id of the trial they made, and null when they made none', async () => {
    renderWithIcons(
      <Lab
        instruments={[instrument('A'), instrument('B')]}
        storageKey="ids"
        storage={createMemoryAdapter()}
      >
        <CaptureLab />
      </Lab>,
    );
    await waitFor(() => expect(labRef?.trials).toHaveLength(1));
    const made: { added: string | null; swapped: string | null; none: string | null } = {
      added: null,
      swapped: null,
      none: 'unset',
    };
    act(() => {
      made.added = lab().addTrial('B');
    });
    expect(made.added).not.toBeNull();
    expect(lab().trials.find((trial) => trial.id === made.added)?.instrumentName).toBe('B');

    act(() => {
      made.swapped = lab().swapTrial(made.added ?? '', 'A');
    });
    expect(made.swapped).not.toBeNull();
    expect(made.swapped).not.toBe(made.added);
    expect(lab().trials.find((trial) => trial.id === made.swapped)?.instrumentName).toBe('A');

    act(() => {
      made.none = lab().swapTrial('no-such-trial', 'A');
    });
    expect(made.none).toBeNull();
  });
});
