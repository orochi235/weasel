import { afterEach, describe, expect, it } from 'vitest';
import { usedCssVars } from './cssVarUse';

const added: Element[] = [];
afterEach(() => {
  for (const el of added.splice(0)) el.remove();
});

function addStyle(css: string): void {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  added.push(style);
}

/** A story root holding `html`, inside a wrapper standing for the page around it. */
function mount(html: string): HTMLElement {
  const page = document.createElement('div');
  page.className = 't-page';
  const root = document.createElement('div');
  root.className = 't-root';
  root.innerHTML = html;
  page.append(root);
  document.body.append(page);
  added.push(page);
  return root;
}

const tVars = (set: Set<string>) => [...set].filter((name) => name.startsWith('--t-')).sort();

describe('usedCssVars', () => {
  it('counts a var read by a rule matching an element in the story, and not one whose rule matches nothing', () => {
    addStyle('.t-chip { color: var(--t-chip); } .t-absent { color: var(--t-absent); }');
    const root = mount('<span class="t-chip"></span>');
    expect(tVars(usedCssVars(document, root))).toEqual(['--t-chip']);
  });

  it('follows a used var through the definitions that reach the story, an ancestor’s included', () => {
    addStyle(
      '.t-page { --t-fg: var(--t-ink); --t-ink: var(--t-base); --t-spare: var(--t-unread); } ' +
        '.t-chip { color: var(--t-fg); } .t-elsewhere { --t-base: var(--t-wrong); }',
    );
    const root = mount('<span class="t-chip"></span>');
    expect(tVars(usedCssVars(document, root))).toEqual(['--t-base', '--t-fg', '--t-ink']);
  });

  it('follows a definition held in an adopted sheet, where a theme writes its tokens', () => {
    addStyle('.t-chip { color: var(--t-fg); }');
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('.t-page { --t-fg: var(--t-theme-ink); }');
    // jsdom has no adoptedStyleSheets of its own.
    Object.defineProperty(document, 'adoptedStyleSheets', { value: [sheet], configurable: true });
    try {
      expect(tVars(usedCssVars(document, mount('<span class="t-chip"></span>')))).toEqual(['--t-fg', '--t-theme-ink']);
    } finally {
      delete (document as { adoptedStyleSheets?: unknown }).adoptedStyleSheets;
    }
  });

  it('does not count what an ancestor’s own declarations read', () => {
    addStyle('.t-page { color: var(--t-page-ink); }');
    expect(tVars(usedCssVars(document, mount('<span></span>')))).toEqual([]);
  });

  it('counts a rule that applies only on hover, focus, or to a pseudo-element', () => {
    addStyle(
      '.t-chip:hover { color: var(--t-hover); } .t-chip:focus-visible { outline-color: var(--t-ring); } ' +
        '.t-chip::before { content: ""; color: var(--t-mark); }',
    );
    const root = mount('<span class="t-chip"></span>');
    expect(tVars(usedCssVars(document, root))).toEqual(['--t-hover', '--t-mark', '--t-ring']);
  });

  it('includes variable reads inside a negated interaction state', () => {
    addStyle('.t-chip:not(.disabled:hover) { color: var(--t-ink); }');
    expect(tVars(usedCssVars(document, mount('<span class="t-chip disabled"></span>')))).toEqual(['--t-ink']);
  });

  it('follows dependencies after a semicolon inside a custom property value', () => {
    addStyle('.t-chip { background: var(--t-icon); }');
    const root = mount('<span class="t-chip"></span>');
    root.parentElement!.setAttribute('style', '--t-icon: image-set(url("data:image/svg+xml;utf8,x") 1x, var(--t-hi) 2x)');
    expect(tVars(usedCssVars(document, root))).toEqual(['--t-hi', '--t-icon']);
  });

  it('reads keyframes named by the story and skips unused keyframes', () => {
    addStyle(
      '@keyframes travel { to { transform: translateX(var(--t-distance)); } } ' +
        '@keyframes unused { to { opacity: var(--t-unused); } } ' +
        '.t-chip { animation-name: travel; }',
    );
    expect(tVars(usedCssVars(document, mount('<span class="t-chip"></span>')))).toEqual(['--t-distance']);
  });

  it('reads rules inside @media, and inline styles in the story', () => {
    addStyle('@media (min-width: 1px) { .t-chip { color: var(--t-media); } }');
    const root = mount('<span class="t-chip" style="--t-own: var(--t-deep); margin: var(--t-own)"></span>');
    expect(tVars(usedCssVars(document, root))).toEqual(['--t-deep', '--t-media', '--t-own']);
  });

  it("counts a var a nested rule reads where it reaches into the story, and not its ancestor parent's own", () => {
    addStyle(
      '.t-page { color: var(--t-page-ink); & .t-chip { color: var(--t-nested); } > .t-root > .t-absent { color: var(--t-miss); } ' +
        '.t-chip { margin: var(--t-relative); } }',
    );
    const root = mount('<span class="t-chip"></span>');
    expect(tVars(usedCssVars(document, root))).toEqual(['--t-nested', '--t-relative']);
  });

  it('takes an ampersand in a string or an escape as text, not as the parent', () => {
    addStyle(
      '.t-page { [title="a & b"] { color: var(--t-quoted); } .t-c\\&d { margin: var(--t-escaped); } ' +
        '& [title="a & b"] { padding: var(--t-both); } } .t-absent { [title="a & b"] { color: var(--t-miss); } }',
    );
    const root = mount('<span class="t-c&amp;d" title="a &amp; b"></span>');
    expect(tVars(usedCssVars(document, root))).toEqual(['--t-both', '--t-escaped', '--t-quoted']);
  });
});

it('reads var functions through comments and skips quoted examples', () => {
  const root = mount(`<span style='content: "var(--t-example)"; color: var(/* foreground */ --t-ink)'></span>`);
  expect(tVars(usedCssVars(document, root))).toEqual(['--t-ink']);
});

it('reads uppercase VAR functions in inline styles', () => {
  expect(tVars(usedCssVars(document, mount('<span style="color: VAR(--t-ink)"></span>')))).toEqual(['--t-ink']);
});

it('keeps quoted state names in attribute selectors', () => {
  addStyle('[data-selector=":hover"] { color: var(--t-ink); }');
  expect(tVars(usedCssVars(document, mount('<span data-selector=":hover"></span>')))).toEqual(['--t-ink']);
});

it('keeps a state-only branch in a selector list', () => {
  addStyle('.t-chip:is(:hover, .selected) { color: var(--t-ink); }');
  expect(tVars(usedCssVars(document, mount('<span class="t-chip"></span>')))).toEqual(['--t-ink']);
});

it('keeps a state-only descendant compound', () => {
  addStyle('.t-page :hover { color: var(--t-ink); }');
  expect(tVars(usedCssVars(document, mount('<span></span>')))).toEqual(['--t-ink']);
});

it('treats an inline alias after a comment as a definition', () => {
  expect(tVars(usedCssVars(document, mount('<span style="/* alias */ --t-unused: var(--t-ink)"></span>')))).toEqual([]);
});

it('reads declarations after a quoted brace in the selector', () => {
  addStyle('[aria-label="{"] { --t-unused: var(--t-ink); }');
  expect(tVars(usedCssVars(document, mount('<span aria-label="{"></span>')))).toEqual([]);
});

it('counts a scoped declaration only inside its start and limit', () => {
  addStyle('@scope (.preview) to (.limit) { button { color: var(--t-ink); } }');
  expect(tVars(usedCssVars(document, mount('<button></button>')))).toEqual([]);
  expect(tVars(usedCssVars(document, mount('<div class="preview"><div class="limit"><button></button></div></div>')))).toEqual([]);
  expect(tVars(usedCssVars(document, mount('<div class="preview"><button></button></div>')))).toEqual(['--t-ink']);
});
