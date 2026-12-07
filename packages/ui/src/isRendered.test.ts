import { afterEach, describe, expect, it } from 'vitest';
import { isRendered } from './isRendered';

afterEach(() => {
  document.body.replaceChildren();
  delete (HTMLElement.prototype as Partial<HTMLElement>).checkVisibility;
});

/** Gives jsdom a `checkVisibility` as a browser has it: `display` read on the element and every ancestor, and
 *  `visibility` only under `checkVisibilityCSS`, as an older Chromium reads it. */
function withCheckVisibility(): void {
  HTMLElement.prototype.checkVisibility = function checkVisibility(this: HTMLElement, options?: CheckVisibilityOptions) {
    for (let at: Element | null = this; at; at = at.parentElement) {
      if (getComputedStyle(at).display === 'none') return false;
    }
    return !options?.checkVisibilityCSS || getComputedStyle(this).visibility === 'visible';
  };
}

function mount(html: string): HTMLElement {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  return host;
}

describe('isRendered with checkVisibility', () => {
  it('reads visibility in a browser that knows only the option\'s first name', () => {
    withCheckVisibility();
    expect(isRendered(mount('<button style="visibility: hidden">b</button>').querySelector('button')!)).toBe(false);
  });
});
