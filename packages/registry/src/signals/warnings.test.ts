import { describe, expect, it } from 'vitest';
import { Warnings } from './warnings';

describe('Warnings', () => {
  it('says each sentence once, in the order first met, and names a list\'s items in one', () => {
    const w = new Warnings();
    w.list('Dropped', 'a');
    w.add('One.');
    w.list('Dropped', 'b');
    w.list('Dropped', 'a');
    w.add('One.');
    expect(w.all()).toEqual(['Dropped: a, b.', 'One.']);
  });

  it('preserves a plain warning and a list with the same lead in either order', () => {
    const plainFirst = new Warnings();
    plainFirst.add('Dropped');
    plainFirst.list('Dropped', 'a');
    expect(plainFirst.all()).toEqual(['Dropped', 'Dropped: a.']);

    const listFirst = new Warnings();
    listFirst.list('Dropped', 'a');
    listFirst.add('Dropped');
    listFirst.add('Dropped: a.');
    expect(listFirst.all()).toEqual(['Dropped: a.', 'Dropped']);
  });
});
