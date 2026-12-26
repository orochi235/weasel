import { expect, it } from 'vitest';
import { collapseRunWhitespace, KeptChars, preservedRun } from './textWhitespace';

it('counts the same characters that whitespace collapse keeps across a preserved span', () => {
  const counter = new KeptChars(false);
  const runs = [{ text: '  X' }, preservedRun({ text: 'A ' }), { text: '  B' }];
  const counts = runs.map((run, index) => counter.take(run.text, index === 1));
  collapseRunWhitespace(runs);
  expect(counts).toEqual(runs.map((run) => Array.from(run.text).length));
});
