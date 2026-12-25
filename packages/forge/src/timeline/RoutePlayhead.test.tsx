import { type ClockHandle, createClock } from '@weasel-js/clock';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const lab = vi.hoisted(() => ({
  trials: [] as { id: string; instrumentName: string }[],
  focusedTrialId: null as string | null,
  handles: new Map<string, unknown>(),
}));

vi.mock('@weasel-js/labkit', () => ({
  useLabContext: () => lab,
  useTrialClockHandle: (id: string) => lab.handles.get(id) ?? null,
}));

const { RoutePlayhead } = await import('./RoutePlayhead');
const { flushRouteParams, dropRouteParams } = await import('../shell/useRoute');

/** Moves the hash to `hash` and tells the page, as following a link does. */
function go(hash: string): void {
  act(() => {
    history.replaceState(null, '', hash);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

describe('RoutePlayhead', () => {
  let a: ClockHandle;
  beforeEach(() => {
    a = createClock({ duration: 5000 });
    lab.trials = [
      { id: 'ta', instrumentName: 'a' },
      { id: 'tb', instrumentName: 'b' },
    ];
    lab.handles = new Map([['ta', a]]);
    history.replaceState(null, '', '#/');
  });
  afterEach(() => {
    cleanup();
    dropRouteParams();
  });

  it('pauses a playing clock at a URL time it already shows', () => {
    a.clock.seek(1500);
    a.clock.rate = 1;
    history.replaceState(null, '', '#/a?t=1.5');
    render(<RoutePlayhead />);
    expect(a.clock.rate).toBe(0);
    expect(a.clock.elapsed).toBe(1500);
    expect(location.hash).toBe('#/a?t=1.5');
  });

  it('applies a time named on coming back to a story through one with no clock', () => {
    history.replaceState(null, '', '#/a?t=1');
    render(<RoutePlayhead />);
    expect(a.clock.elapsed).toBe(1000);
    go('#/b');
    go('#/a?t=2');
    expect(a.clock.elapsed).toBe(2000);
    expect(location.hash).toBe('#/a?t=2');
  });

  it('applies a time named on coming back to a story through one no trial shows', () => {
    lab.trials = [{ id: 'ta', instrumentName: 'a' }];
    history.replaceState(null, '', '#/a?t=1');
    render(<RoutePlayhead />);
    go('#/c');
    go('#/a?t=2');
    expect(a.clock.elapsed).toBe(2000);
  });

  it('leaves a clock paused between whole ms where it is when the hash changes to the time it shows', () => {
    a.clock.seek(1234.567);
    history.replaceState(null, '', '#/a');
    render(<RoutePlayhead />);
    flushRouteParams();
    expect(location.hash).toBe('#/a?t=1.235');
    go('#/a?t=1.235');
    expect(a.clock.elapsed).toBe(1234.567);
  });

  it('applies a time still waiting for its span to the clock that replaces the trial\'s', () => {
    history.replaceState(null, '', '#/a?t=8');
    const { rerender } = render(<RoutePlayhead />);
    const b = createClock({ duration: 10000 });
    lab.handles = new Map([['ta', b]]);
    rerender(<RoutePlayhead />);
    expect(b.clock.elapsed).toBe(8000);
    expect(location.hash).toBe('#/a?t=8');
  });

  it('moves a paused clock to its start when the hash changes to the same story with no time', () => {
    history.replaceState(null, '', '#/a?t=2');
    render(<RoutePlayhead />);
    expect(a.clock.elapsed).toBe(2000);
    go('#/a');
    expect(a.clock.elapsed).toBe(0);
    expect(location.hash).toBe('#/a');
  });

  it('never writes its playhead into another story’s hash', () => {
    history.replaceState(null, '', '#/a');
    render(<RoutePlayhead />);
    history.replaceState(null, '', '#/b');
    a.clock.seek(1500);
    expect(location.hash).toBe('#/b');
  });
});
