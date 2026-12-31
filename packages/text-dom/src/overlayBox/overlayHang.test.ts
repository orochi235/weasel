import { describe, expect, it } from 'vitest';
import { domToRuns, normalizeSmallCaps, runsToDom } from '../domText/domRuns';
import { hungSpans } from './overlayHang';
import { styleStateFromElement, EMPTY_STYLE } from '../domText/runStyle';

/** `parent`'s text, each hang piece bracketed and its closing one marked. */
function shown(parent: Element): string {
  let out = '';
  const walk = (n: Node): void => {
    if (n.nodeType === 3) { out += (n as Text).data; return; }
    const el = n as HTMLElement;
    const hang = el.getAttribute('data-hang');
    if (hang !== null) out += hang === 'end' ? '[' : '{';
    el.childNodes.forEach(walk);
    if (hang !== null) out += hang === 'end' ? ']' : '}';
  };
  parent.childNodes.forEach(walk);
  return out;
}

describe('hungSpans', () => {
  it('finds the spaces and tabs before each hard break and at the end of the text', () => {
    expect(hungSpans('Total   ')).toEqual([{ start: 5, end: 8 }]);
    expect(hungSpans('a \t\nb  \u2029c')).toEqual([{ start: 1, end: 3 }, { start: 5, end: 7 }]);
    expect(hungSpans('  \n')).toEqual([{ start: 0, end: 2 }]);
    expect(hungSpans('a b')).toEqual([]);
    // A no-break space is ink to the canvas, so it ends the run.
    expect(hungSpans('a\u00a0 ')).toEqual([{ start: 2, end: 3 }]);
  });
});

describe('hang pieces', () => {
  it('writes one per line, split where the runs split, and reads back the same runs', () => {
    const runs = [{ text: 'Tot' }, { text: 'al  ', bold: true }, { text: ' \nab ', italic: true }];
    const parent = document.createElement('div');
    runsToDom(runs, parent);
    expect(shown(parent)).toBe('Total{  }[ ]\nab[ ]');
    expect(domToRuns(parent)).toEqual(runs);
  });

  it('is no style of its own, even with the margin the overlay gives it', () => {
    const parent = document.createElement('div');
    runsToDom([{ text: 'a  ' }], parent);
    const piece = parent.querySelector<HTMLElement>('[data-hang]')!;
    piece.style.marginRight = '-12px';
    expect(styleStateFromElement(piece, EMPTY_STYLE)).toBe(EMPTY_STYLE);
  });

  it('hangs the spaces of small caps, keeping the letters in their pieces', () => {
    const parent = document.createElement('div');
    runsToDom([{ text: 'ab  ', fontVariantCaps: 'small-caps' }], parent);
    expect(parent.querySelector('[data-small-caps]')?.textContent).toBe('ab');
    expect(parent.querySelector('[data-hang]')?.textContent).toBe('  ');
  });

  it('is made as spaces are typed after the words, and dissolved once a letter follows them', () => {
    const parent = document.createElement('div');
    runsToDom([{ text: 'Total' }], parent);
    (parent.querySelector('[data-run]')!.firstChild as Text).appendData('  ');
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect(shown(parent)).toBe('Total[  ]');
    expect(normalizeSmallCaps(parent)).toBe(false);
    (parent.querySelector('[data-hang]')!.firstChild as Text).appendData('x');
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect(shown(parent)).toBe('Total  x');
    expect(parent.querySelector('[data-hang]')).toBeNull();
  });

  it('moves when a line break is typed after the spaces', () => {
    const parent = document.createElement('div');
    runsToDom([{ text: 'ab  cd' }], parent);
    const text = parent.querySelector('[data-run]')!.firstChild as Text;
    text.insertData(4, '\n');
    normalizeSmallCaps(parent);
    expect(shown(parent)).toBe('ab[  ]\ncd');
  });

  it('takes in the piece of a run before when the next run gains a letter', () => {
    const parent = document.createElement('div');
    runsToDom([{ text: 'a ' }, { text: ' ', bold: true }], parent);
    expect(shown(parent)).toBe('a{ }[ ]');
    (parent.querySelector('[data-run]:last-child [data-hang]')!.firstChild as Text).appendData('b');
    normalizeSmallCaps(parent);
    expect(shown(parent)).toBe('a  b');
  });

  it('unwraps one an edit nested styled text in, keeping that text\'s style', () => {
    const parent = document.createElement('div');
    runsToDom([{ text: 'a  ' }], parent);
    const bold = document.createElement('b');
    bold.textContent = 'x';
    parent.querySelector('[data-hang]')!.append(bold);
    normalizeSmallCaps(parent);
    expect(parent.querySelector('[data-hang]')).toBeNull();
    expect(domToRuns(parent)).toEqual([{ text: 'a  ' }, { text: 'x', bold: true }]);
  });

  it('hangs bare text outside any run', () => {
    const parent = document.createElement('div');
    parent.append('Total   \nab');
    normalizeSmallCaps(parent);
    expect(shown(parent)).toBe('Total[   ]\nab');
  });
});
