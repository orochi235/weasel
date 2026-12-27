import './useCopyScroll.browser.test.css';
import { cleanup, render } from '@testing-library/react';
import { useCopyScroll } from '@weasel-js/forge/testing/loupe';
import { useLayoutEffect } from 'react';
import { afterEach, beforeEach, expect, it } from 'vitest';

// Where a scroller stands is layout: a real browser's.

let page: HTMLElement;

beforeEach(() => {
  page = document.body.appendChild(document.createElement('div'));
  page.className = 'fg-cs-test';
});

afterEach(() => {
  cleanup();
  page.remove();
});

const TALL = '<div class="fg-cs-test-content fg-cs-test-content--tall"></div>';
const SHORT = '<div class="fg-cs-test-content"></div>';

/** A story host whose scroller holds `content` and stands at `left`, `top`. */
function mainAt(left: number, top: number, content = TALL) {
  const host = page.appendChild(document.createElement('div'));
  host.innerHTML = `<div class="fg-story__scroll">${content}</div>`;
  const scroller = host.firstElementChild as HTMLElement;
  scroller.scrollTo({ left, top, behavior: 'instant' });
  return { host, scroller };
}

/** A lens's slot holding a copy of `content`. */
function copyOf(content: string) {
  const slot = page.appendChild(document.createElement('div'));
  slot.innerHTML = `<div class="fg-lens-copy"><div data-fg-copy><div class="fg-story__scroll">${content}</div></div></div>`;
  return { slot, scroller: slot.querySelector<HTMLElement>('.fg-story__scroll')! };
}

function Follow({ main, slot }: { main: HTMLElement; slot: HTMLElement }) {
  const sync = useCopyScroll(main, slot);
  useLayoutEffect(sync);
  return null;
}

const standing = (el: HTMLElement) => [el.scrollLeft, el.scrollTop];

it('stands a copy where the story does at once, on both axes, under a smooth scroll-behavior', async () => {
  page.classList.add('fg-cs-test--smooth');
  const main = mainAt(40, 300);
  const copy = copyOf(TALL);
  render(<Follow main={main.host} slot={copy.slot} />);
  expect(standing(copy.scroller)).toEqual([40, 300]);
  const heard = new Promise<void>((done) => main.scroller.addEventListener('scroll', () => done(), { once: true }));
  main.scroller.scrollTo({ left: 90, top: 700, behavior: 'instant' });
  await heard;
  expect(standing(copy.scroller)).toEqual([90, 700]);
});
