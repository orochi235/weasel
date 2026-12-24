import { act, render, screen } from '@testing-library/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { describe, expect, it } from 'vitest';
import { valueRecord } from './labRecords';
import { openLabStore } from './openLabStore';
import { Persistence } from './Persistence';
import { usePersistedState } from './usePersistedState';

function Tab() {
  const [tab, setTab] = usePersistedState('tab', 'shape');
  return (
    <button type="button" onClick={() => setTab('text')}>
      {tab}
    </button>
  );
}

describe('a <Persistence> beside a lab on its key', () => {
  it("shows a value the lab's records take, and the lab holds what it sets", async () => {
    const storage = createMemoryAdapter();
    const lab = await openLabStore({ storageKey: 'k', storage });
    render(
      <Persistence storageKey="k" storage={storage}>
        <Tab />
      </Persistence>,
    );
    await screen.findByText('shape');
    await act(async () => lab.records.set(valueRecord(null, 'tab'), 'color'));
    const button = screen.getByText('color');
    act(() => button.click());
    expect(screen.getByText('text')).toBeInTheDocument();
    expect(lab.records.get(valueRecord(null, 'tab'))).toBe('text');
    await lab.close();
  });
});
