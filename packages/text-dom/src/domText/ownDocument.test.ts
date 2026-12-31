import { afterEach, describe, expect, it } from 'vitest';
import { resolveTextStyle } from '@weasel-js/text';
import { charOffsetToDomPosition, domPositionToCharOffset, domToRuns } from './domRuns';
import { openEditOverlay } from '../editing/editOverlay';
import { readSelectionOffsets } from './overlaySelection';

/** A same-origin iframe's document, whose nodes are not the test window's `Element`s. */
function frameDocument(): Document {
  const frame = document.createElement('iframe');
  document.body.appendChild(frame);
  return frame.contentDocument!;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('an editor in another document', () => {
  it('maps caret offsets through formatted text made in an iframe', () => {
    const doc = frameDocument();
    const el = doc.createElement('div');
    el.innerHTML = '<span>hello</span>';
    doc.body.appendChild(el);
    const text = el.querySelector('span')!.firstChild!;
    expect(domToRuns(el)).toEqual([{ text: 'hello' }]);
    expect(charOffsetToDomPosition(el, 3)).toEqual({ node: text, offset: 3 });
    expect(domPositionToCharOffset(el, text, 3)).toBe(3);
  });

  it('opens with its selection in the document the overlay is mounted in', () => {
    const doc = frameDocument();
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    const style = resolveTextStyle({ fontSize: 16 });
    const frame = { pose: () => ({ x: 0, y: 0, width: 200, height: 40, fontSize: 16 }), clip: () => null, style: () => style };
    const opened = openEditOverlay(container, { text: 'abc', runs: undefined, style }, frame, 0, 'all');
    expect(opened.overlay.ownerDocument).toBe(doc);
    expect(readSelectionOffsets(opened.overlay)).toEqual({ start: 0, end: 3 });
    opened.remove();
  });
});
