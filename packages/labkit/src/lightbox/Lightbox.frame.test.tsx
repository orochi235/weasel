import { act, fireEvent } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { createPortal } from 'react-dom';
import { afterEach, describe, expect, it } from 'vitest';
import { Lightbox } from './Lightbox';

const frames: HTMLIFrameElement[] = [];
afterEach(() => {
  for (const f of frames.splice(0)) f.remove();
});

/** A same-origin frame's body, for a lightbox this document's React portals into. */
function frameBody(): HTMLElement {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  frames.push(frame);
  return (frame.contentDocument as Document).body;
}

describe('a Lightbox portaled into a frame', () => {
  it("hears Escape in the frame's document and hands focus back there", () => {
    const body = frameBody();
    const doc = body.ownerDocument;
    const before = doc.createElement('button');
    body.append(before);
    renderWithIcons(
      createPortal(
        <Lightbox>
          <div />
        </Lightbox>,
        body,
      ),
    );
    const root = () => body.querySelector('.lk-lightbox') as HTMLElement;
    before.focus();
    act(() => {
      fireEvent.click(root().querySelector('.lk-lightbox__open') as HTMLElement);
    });
    expect(root().classList.contains('lk-lightbox--expanded')).toBe(true);
    act(() => {
      fireEvent.keyDown(doc.body, { key: 'Escape' });
    });
    expect(root().classList.contains('lk-lightbox--expanded')).toBe(false);
    expect(doc.activeElement).toBe(before);
  });

  it('closes on Escape in its own document while one in another document is open', () => {
    const body = frameBody();
    renderWithIcons(
      <>
        <Lightbox label="here">
          <div />
        </Lightbox>
        {createPortal(
          <Lightbox label="framed">
            <div />
          </Lightbox>,
          body,
        )}
      </>,
    );
    const here = document.querySelector('.lk-lightbox') as HTMLElement;
    const framed = body.querySelector('.lk-lightbox') as HTMLElement;
    const open = (el: HTMLElement) => el.classList.contains('lk-lightbox--expanded');
    act(() => {
      fireEvent.click(here.querySelector('.lk-lightbox__open') as HTMLElement);
    });
    act(() => {
      fireEvent.click(framed.querySelector('.lk-lightbox__open') as HTMLElement);
    });
    act(() => {
      fireEvent.keyDown(document.body, { key: 'Escape' });
    });
    expect([open(here), open(framed)]).toEqual([false, true]);
  });
});
