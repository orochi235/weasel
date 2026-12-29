import { act, render, screen } from '@testing-library/react';
import { createMemoryAdapter } from '@weasel-js/storage';
import { useEffect } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { CURRENT_DOCUMENT_VERSION } from './document';
import { labPrefix, META_RECORD, valueRecord } from './labRecords';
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

  it('keeps the mounted children when a loaded cache becomes read-only', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const backing = new Map<string, unknown>();
    const storage = createMemoryAdapter(backing);
    const lab = await openLabStore({ storageKey: 'k', storage });
    const mounted = vi.fn();
    function Child() {
      useEffect(() => {
        mounted();
      }, []);
      return <Tab />;
    }
    const tree = (fallback: string) => (
      <Persistence storageKey="k" storage={storage} fallback={fallback}>
        <Child />
      </Persistence>
    );
    const { rerender } = render(tree('loading'));
    await screen.findByText('shape');
    await act(async () => {
      await createMemoryAdapter(backing).set(labPrefix('k') + META_RECORD, {
        version: CURRENT_DOCUMENT_VERSION + 1,
        mode: 'auto',
      });
    });
    expect(lab.records.writable).toBe(false);
    await act(async () => rerender(tree('waiting')));
    expect(mounted).toHaveBeenCalledOnce();
    await lab.close();
    warn.mockRestore();
  });
});
