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

describe('isRendered under an undrawn container', () => {
  it('reads only below the container, so the container shown later keeps a way in', () => {
    withCheckVisibility();
    const page = mount('<div class="bar"><button>a</button><span style="display: none"><button>b</button></span></div>');
    page.style.display = 'none';
    const bar = page.querySelector<HTMLElement>('.bar')!;
    const [a, b] = Array.from(bar.querySelectorAll('button'));
    expect(isRendered(a!, bar)).toBe(true);
    expect(isRendered(b!, bar)).toBe(false);
    expect(isRendered(a!)).toBe(false);
  });
});

describe('isRendered without checkVisibility', () => {
  it('reads an element outside the document as not drawn', () => {
    const staging = document.createElement('div');
    staging.innerHTML = '<button>b</button>';
    expect(isRendered(staging.querySelector('button')!)).toBe(false);
  });
});

describe('isRendered without checkVisibility, by content-visibility', () => {
  it('reads a control in a section with content-visibility: hidden as not drawn', () => {
    const section = mount('<section style="content-visibility: hidden"><button>b</button></section>');
    expect(isRendered(section.querySelector('button')!)).toBe(false);
  });

  it('reads an element with content-visibility: hidden of its own as drawn', () => {
    const section = mount('<section style="content-visibility: hidden">s</section>');
    expect(isRendered(section.querySelector('section')!)).toBe(true);
  });
});

describe('isRendered without checkVisibility, across a shadow root', () => {
  it('reads a hidden shadow host as hiding what its shadow root holds', () => {
    const host = mount('');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<div><button style="visibility: visible">b</button></div>';
    host.style.display = 'none';
    expect(isRendered(root.querySelector('button')!)).toBe(false);
  });

  it('reads a slotted element through the slot it is drawn in', () => {
    const host = mount('<button>b</button>');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<div style="display: none"><slot></slot></div>';
    expect(isRendered(host.querySelector('button')!)).toBe(false);
  });
});

it('keeps descendants that inherit their visibility from a hidden roving root', () => {
  const root = mount('<button>Inherited</button><button style="visibility: collapse">Collapsed</button>');
  root.style.visibility = 'hidden';
  const [inherited, collapsed] = root.querySelectorAll('button');
  expect(isRendered(inherited!, root)).toBe(true);
  expect(isRendered(collapsed!, root)).toBe(false);
});

it('matches image map names by case', () => {
  const root = mount('<map name="route"><area href="#stop"></map><img usemap="#Route"><img usemap="#route" hidden>');
  expect(isRendered(root.querySelector('area')!)).toBe(false);
});

it('uses any rendered image associated with the map', () => {
  const root = mount('<map name="route"><area href="#stop"></map><img usemap="#route" hidden><img usemap="#route">');
  expect(isRendered(root.querySelector('area')!)).toBe(true);
});

it('selects a future tab stop under a root that skips drawing its contents', () => {
  const root = mount('<button>Control</button>');
  root.style.contentVisibility = 'hidden';
  root.checkVisibility = () => true;
  const control = root.querySelector('button')!;
  control.checkVisibility = () => false;
  expect(isRendered(control, root)).toBe(true);
});

it('rejects boxless and explicitly hidden tab stops in a hidden root', () => {
  const root = mount('<button style="display: contents">Boxless</button><button style="visibility: hidden">Hidden</button>');
  root.style.visibility = 'hidden';
  for (const button of root.querySelectorAll('button')) expect(isRendered(button, root)).toBe(false);
});
