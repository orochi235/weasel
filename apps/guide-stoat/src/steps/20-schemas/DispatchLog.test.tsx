import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { WeaselProvider } from '@weasel-js/core';
import { useDepSource } from '@weasel-js/routing/react';
import { createDispatchTrace, type DispatchRecord, type RecordCandidate } from '@weasel-js/routing';
import { DispatchLog as DragsLog } from '../14-drags/DispatchLog';
import { DispatchLog as KeysLog } from '../15-keys/DispatchLog';
import { DispatchLog } from './DispatchLog';
import { Stoat } from './Stoat';

/** A handled input no binding matched: what the tests vary. */
const RECORD: DispatchRecord = {
  kind: 'dispatch', ts: 0, input: { eventKind: 'key', modifiers: { alt: false, ctrl: false, meta: false, shift: false }, viewId: null },
  matched: [], dropped: [], passes: ['all'], ranked: [], predicted: false, fired: null, outcome: 'handled',
};

/** A binding that matched. */
const CANDIDATE: RecordCandidate = { actionId: 'x', routes: ['key'], scope: 'hotkey', ownerId: null, namesView: false, specificity: [0, 0, 0, 0] };

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

it('logs the wheel that makes the overview active in a production build, and each input once', () => {
  vi.stubEnv('NODE_ENV', 'production');
  const view = render(<Stoat />);
  const log = view.getByRole('list', { name: 'Dispatches' });
  const main = view.container.querySelector('.stoat-stage canvas')!;
  const overview = view.getByRole('group', { name: 'Overview' }).querySelector('canvas')!;
  const lines = () => [...log.children].map((row) => row.querySelector('code')!.textContent);
  fireEvent.wheel(main, { deltaY: 10 });
  expect(lines()).toEqual(['wheel']);
  fireEvent.wheel(overview, { deltaY: 10 });
  expect(lines()).toEqual(['wheel', 'wheel']);
  fireEvent.wheel(main, { deltaY: 10 });
  expect(lines()).toEqual(['wheel', 'wheel', 'wheel']);
});

describe.each([
  ['14', DragsLog], ['15', KeysLog], ['20', DispatchLog],
] as const)("step %s's log", (_, Log) => {
  /** The log over a trace of its own, which `push` records into, and the log's lines. */
  function logOver() {
    const trace = createDispatchTrace(20, true);
    function Trace() {
      useDepSource('dispatchTrace', () => trace);
      return null;
    }
    const view = render(<WeaselProvider><Trace /><Log /></WeaselProvider>);
    const log = view.getByRole('list', { name: /^Dispatches/ });
    const push = (record: Partial<DispatchRecord>) => act(() => trace.push({ ...RECORD, ...record }));
    return { log, push, lines: () => [...log.children].map((row) => row.querySelector('p')!.textContent) };
  }

  it('names Space as a route does, not as a blank', () => {
    const { push, lines } = logOver();
    push({ input: { ...RECORD.input, eventKind: 'keyHeld', key: ' ' }, matched: [CANDIDATE], fired: 'tool.hand' });
    expect(lines()).toEqual(['keyHeld Space ran tool.hand: handled']);
  });

  it('names the physical key only where it differs from the key', () => {
    const { push, lines } = logOver();
    const press = (key: string, code: string) =>
      push({ input: { ...RECORD.input, key, code }, matched: [CANDIDATE], fired: 'x' });
    press('Delete', 'Delete');
    press(' ', 'Space');
    press('å', 'BracketRight');
    expect(lines()).toEqual([
      'key å (BracketRight) ran x: handled', 'key Space ran x: handled', 'key Delete ran x: handled',
    ]);
  });

  it('can be reached from the keyboard, to scroll it', () => {
    const { log } = logOver();
    expect(log.tabIndex).toBe(0);
  });
});

describe.each([['14', DragsLog], ['15', KeysLog], ['20', DispatchLog]] as const)(
  "step %s's log with a keymap open", (_, Log) => {
    it('shows an Escape the keymap took with no binding matching, with no grid, and leaves out an unhandled press', () => {
      const trace = createDispatchTrace(20, true);
      function Trace() {
        useDepSource('dispatchTrace', () => trace);
        return null;
      }
      const view = render(<WeaselProvider><Trace /><Log /></WeaselProvider>);
      const log = view.getByRole('list', { name: /^Dispatches/ });
      act(() => trace.push({ ...RECORD, input: { ...RECORD.input, eventKind: 'key', key: 'a' }, matched: [CANDIDATE], fired: 'arrange.open' }));
      act(() => trace.push({ ...RECORD, input: { ...RECORD.input, eventKind: 'pointerdown' }, outcome: 'unhandled' }));
      act(() => trace.push({ ...RECORD, input: { ...RECORD.input, eventKind: 'key', key: 'Escape' }, passes: [], skipped: 'keymap' }));
      const rows = [...log.children];
      expect(rows.map((row) => row.querySelector('p')!.textContent)).toEqual([
        'key Escape was taken by the open keymap: handled', 'key a ran arrange.open: handled',
      ]);
      expect(rows[0].querySelector('table')).toBeNull();
    });
  },
);
