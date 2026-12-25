import { describe, it, expect } from 'vitest';
import { snapMods, SNAP_ROLES } from './roles';
import { createSnapOutcomeStore } from './outcomeStore';
import type { SnapMark } from './types';

const keys = { alt: false, shift: false, meta: false, ctrl: false };

describe('snapMods', () => {
  it('reads suspend from Ctrl and constrain from Shift by default', () => {
    expect(SNAP_ROLES['snap.suspend'].keys).toEqual(['ctrl']);
    expect(SNAP_ROLES['snap.constrain'].keys).toEqual(['shift']);
    expect(snapMods({ modifiers: { ...keys, ctrl: true } })).toEqual({ suspend: true, constrain: false });
    expect(snapMods({ modifiers: { ...keys, shift: true } })).toEqual({ suspend: false, constrain: true });
  });

  it('answers from the roles the dispatcher resolved', () => {
    expect(snapMods({ roles: { 'snap.suspend': false, 'snap.constrain': true }, modifiers: { ...keys, ctrl: true } }))
      .toEqual({ suspend: false, constrain: true });
  });
});

describe('createSnapOutcomeStore', () => {
  const LINE: SnapMark = { kind: 'line', from: { x: 0, y: 0 }, to: { x: 1, y: 0 } };

  it('notifies on a change and not on clearing an empty store', () => {
    const store = createSnapOutcomeStore();
    const w = store.writer();
    let calls = 0;
    const off = store.subscribe(() => { calls++; });
    w.write([], false);
    w.write([LINE], false);
    w.write([], false);
    off();
    w.write([LINE], false);
    expect(calls).toBe(2);
  });

  it('notifies once per write, with marks and held agreeing', () => {
    const store = createSnapOutcomeStore();
    const w = store.writer();
    const heard: [number, boolean][] = [];
    store.subscribe(() => heard.push([store.get().length, store.held()]));
    w.write([LINE], true);
    w.write([], false);
    w.write([LINE], true);
    w.end();
    expect(heard).toEqual([[1, true], [0, false], [1, true], [0, false]]);
  });

  it('shows the newest writer, and uncovers the one beneath when it ends', () => {
    const store = createSnapOutcomeStore();
    const trail = store.writer();
    const place = store.writer();
    trail.write([LINE], true);
    place.write([], false);
    expect([store.get(), store.held()]).toEqual([[], false]);
    place.end();
    expect([store.get(), store.held()]).toEqual([[LINE], true]);
    // Ending again, or a writer that never wrote ending, changes nothing.
    place.end();
    store.writer().end();
    expect([store.get(), store.held()]).toEqual([[LINE], true]);
    trail.end();
    expect([store.get(), store.held()]).toEqual([[], false]);
  });
});
