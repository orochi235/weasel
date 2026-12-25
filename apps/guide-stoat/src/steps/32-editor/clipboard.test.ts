import { expect, it } from 'vitest';
import type { PasteOmission } from '@weasel-js/core';
import { omissionNote } from '../28-menus/clipboard';

const omission = (reason: PasteOmission['reason']) => ({ id: 'n', reason, missing: [] }) as unknown as PasteOmission;

it('says how many nodes a paste left out, with each reason once', () => {
  expect(omissionNote([])).toBe('');
  expect(omissionNote([omission('dependency-not-copied'), omission('dependency-not-copied')]))
    .toBe('Paste left out 2: a node it follows was not copied with it');
  expect(omissionNote([
    omission('dependency-not-copied'), omission('container-not-pasted'), omission('dependency-not-copied'),
  ])).toBe(
    'Paste left out 3: 2 because a node it follows was not copied with it, 1 because its container was left out',
  );
});
