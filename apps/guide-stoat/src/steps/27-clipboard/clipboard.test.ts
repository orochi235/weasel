import { expect, it, vi } from 'vitest';
import type { PasteOmission } from '@weasel-js/core';
import { reportEachPaste } from './clipboard';

const LEFT_OUT: PasteOmission[] = [{ id: 'link', reason: 'dependency-not-copied' }];

// The kit calls `onOmitted` for a paste that left something out, then `onPaste` for one that made something.
it.each<[string, (cbs: ReturnType<typeof reportEachPaste>) => void, PasteOmission[]]>([
  ['a clean paste', (cbs) => cbs.onPaste(['a'], []), []],
  ['a partial paste', (cbs) => { cbs.onOmitted(LEFT_OUT); cbs.onPaste(['a'], LEFT_OUT); }, LEFT_OUT],
  ['a paste that made nothing', (cbs) => cbs.onOmitted(LEFT_OUT), LEFT_OUT],
])('reports %s once', (_name, paste, want) => {
  const report = vi.fn();
  paste(reportEachPaste(report));
  expect(report.mock.calls).toEqual([[want]]);
});
