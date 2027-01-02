import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import type { PrefCondition, PrefGroup } from '@weasel-js/prefs';
import { PrefConditionEditor } from './PrefConditionEditor';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

const SCHEMA: PrefGroup = { name: 'Root', children: {
  view: { name: 'View', children: {
    grid: { kind: 'boolean', name: 'Show grid', description: '', default: false },
    step: { kind: 'number', name: 'Zoom step', description: '', default: 10 },
  } },
} };

/** The editor over a condition it holds as JSON, so `value` is a new object on every render. */
function Live({ start, seen }: { start?: PrefCondition; seen: { value?: PrefCondition } }) {
  const [json, setJson] = useState(start === undefined ? undefined : JSON.stringify(start));
  seen.value = json === undefined ? undefined : JSON.parse(json) as PrefCondition;
  return <PrefConditionEditor aria-label="Shown if" schema={SCHEMA} value={seen.value} onChange={(next) => setJson(next === undefined ? undefined : JSON.stringify(next))} />;
}

/** A clipboard whose reads wait until the test settles them, one by one. */
function slowClipboard() {
  const held = { text: '', reads: [] as { resolve(text: string): void; reject(e: unknown): void }[] };
  vi.stubGlobal('navigator', { ...navigator, clipboard: {
    writeText: async (next: string) => { held.text = next; },
    readText: () => new Promise<string>((resolve, reject) => { held.reads.push({ resolve, reject }); }),
  } });
  return held;
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const pickComparison = (option: string) => {
  fireEvent.click(within(screen.getByRole('group', { name: 'Condition 1' })).getAllByRole('button', { name: /comparison/ })[0]!);
  fireEvent.click(screen.getByRole('option', { name: option }));
};

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('ConditionClipboard', () => {
  it('says what a press did for a value built afresh on every render', async () => {
    slowClipboard();
    const seen = {};
    const { rerender } = renderWithIcons(<Live start={{ path: 'view.grid', is: true }} seen={seen} />);
    press('Copy condition');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Copied.'));
    rerender(<Live start={{ path: 'view.grid', is: true }} seen={seen} />);
    expect(screen.getByRole('status')).toHaveTextContent('Copied.');
  });

  it('copies nothing for a condition holding a number JSON cannot write, and says so', async () => {
    const held = slowClipboard();
    held.text = 'before';
    const seen = { value: { path: 'view.step', above: Infinity } as PrefCondition };
    function Fixed() { return <PrefConditionEditor aria-label="Shown if" schema={SCHEMA} value={seen.value} onChange={() => {}} />; }
    renderWithIcons(<Fixed />);
    press('Copy condition');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('The condition holds a number JSON cannot write.'));
    expect(held.text).toBe('before');
  });

  it('drops a paste that reads after the condition was edited', async () => {
    const held = slowClipboard();
    const seen: { value?: PrefCondition } = {};
    renderWithIcons(<Live start={{ path: 'view.grid', is: true }} seen={seen} />);
    press('Paste condition');
    pickComparison('is off');
    const edited = seen.value;
    await act(async () => { held.reads[0]!.resolve(JSON.stringify({ path: 'view.step', above: 4 })); });
    expect(seen.value).toEqual(edited);
  });

  it('keeps the later of two pastes that read out of order', async () => {
    const held = slowClipboard();
    const seen: { value?: PrefCondition } = {};
    renderWithIcons(<Live start={{ path: 'view.grid', is: true }} seen={seen} />);
    press('Paste condition');
    press('Paste condition');
    await act(async () => { held.reads[1]!.resolve(JSON.stringify({ path: 'view.step', above: 4 })); });
    await act(async () => { held.reads[0]!.resolve(JSON.stringify({ path: 'view.step', below: 2 })); });
    expect(seen.value).toEqual({ path: 'view.step', above: 4 });
  });

  it('says a failed read against the condition as it is when the read ends', async () => {
    const held = slowClipboard();
    renderWithIcons(<Live start={{ path: 'view.grid', is: true }} seen={{}} />);
    press('Paste condition');
    pickComparison('is off');
    await act(async () => { held.reads[0]!.reject(new DOMException('denied', 'NotAllowedError')); });
    expect(screen.getByRole('status')).toHaveTextContent('The clipboard could not be read.');
  });

  it('keeps a later Copy\'s status over an earlier paste that fails', async () => {
    const held = slowClipboard();
    renderWithIcons(<Live start={{ path: 'view.grid', is: true }} seen={{}} />);
    press('Paste condition');
    press('Copy condition');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Copied.'));
    await act(async () => { held.reads[0]!.reject(new DOMException('denied', 'NotAllowedError')); });
    expect(screen.getByRole('status')).toHaveTextContent('Copied.');
  });

  it('keeps a later paste\'s failure over an earlier Copy that settles after it', async () => {
    let finish = (): void => {};
    vi.stubGlobal('navigator', { ...navigator, clipboard: {
      writeText: () => new Promise<void>((resolve) => { finish = resolve; }),
      readText: () => Promise.reject(new DOMException('denied', 'NotAllowedError')),
    } });
    renderWithIcons(<Live start={{ path: 'view.grid', is: true }} seen={{}} />);
    press('Copy condition');
    press('Paste condition');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('The clipboard could not be read.'));
    await act(async () => { finish(); });
    expect(screen.getByRole('status')).toHaveTextContent('The clipboard could not be read.');
  });

  it('does not say a status again when the condition changes back to the one it was said for', async () => {
    slowClipboard();
    renderWithIcons(<Live start={{ path: 'view.grid', is: true }} seen={{}} />);
    press('Copy condition');
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Copied.'));
    pickComparison('is off');
    pickComparison('is on');
    expect(screen.queryByText('Copied.')).toBeNull();
  });

  it('keeps its status region mounted, and clears it on a press so a repeated status is said again', async () => {
    slowClipboard();
    renderWithIcons(<Live start={{ path: 'view.grid', is: true }} seen={{}} />);
    const region = screen.getByRole('status');
    expect(region).toHaveTextContent('');
    press('Copy condition');
    await waitFor(() => expect(region).toHaveTextContent('Copied.'));
    press('Copy condition');
    expect(region).toHaveTextContent('');
    await waitFor(() => expect(region).toHaveTextContent('Copied.'));
    expect(screen.getByRole('status')).toBe(region);
  });
});
