import { describe, expect, it, vi } from 'vitest';
import { asNodeId, NodeOutlineError, type NodeOutline } from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import { outlineSession } from './outlineSession';

const flush = () => new Promise((r) => setTimeout(r, 0));

/** A text node whose face never finishes loading: its parts stay pending and `load` settles as `settle` says. */
function brokenFace(settle: 'reject' | 'resolve') {
  const id = asNodeId('t');
  const load = vi.fn(() => (settle === 'reject' ? Promise.reject(new Error('bad font file')) : Promise.resolve()));
  const outline: NodeOutline = {
    stroked: false,
    path: () => { throw new NodeOutlineError('loading', { summary: 'Text', pending: true }); },
    parts: () => { throw new NodeOutlineError('loading', { summary: 'Text', pending: true }); },
    load,
  };
  const notices = { warn: vi.fn() };
  const deps = {
    createOutlinesAdapter: { getSelection: () => [], getOutline: () => outline },
    scene: { get: () => ({ id }) },
    history: { beginJournal: () => ({ cancel: vi.fn(), commit: vi.fn(), entries: () => ({ undo: [] }) }) },
    notices,
  } as unknown as ActionDeps;
  return { session: outlineSession(deps, [id], 'Warp'), load, notices };
}

describe('outlineSession', () => {
  for (const settle of ['reject', 'resolve'] as const) {
    it(`drops and reports text whose face load settles (${settle}) without the face landing`, async () => {
      const { session, load, notices } = brokenFace(settle);
      session.convert();
      await flush();
      session.convert();
      await flush();
      expect(session.waiting()).toBe(false);
      for (let i = 0; i < 3; i++) session.convert();
      expect(load.mock.calls.length).toBeLessThanOrEqual(1);
      expect(notices.warn).toHaveBeenCalledTimes(1);
    });
  }
});
