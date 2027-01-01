import { afterEach, describe, expect, it } from 'vitest';
import { readLinkedSources } from '@weasel-js/svg';
import { tokensReadAt } from './inspect';

// jsdom's CSSOM expands no shorthand holding var(), knows no cascade layer and parses no nesting, so these run in a browser.
describe('tokensReadAt in a browser', () => {
  const made: Element[] = [];
  afterEach(() => {
    for (const el of made.splice(0)) el.remove();
  });

  /** Reads `#t` under `.pane`, against `css` alone. */
  function readsWith(css: string, html: string): string[] {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.append(host);
    made.push(style, host);
    return tokensReadAt(host.querySelector('#t')!, host.querySelector('.pane')!, [style.sheet!]);
  }

  it('lets a later shorthand reset the longhand an earlier rule set', () => {
    const css = `.btn { background-color: var(--wzl-surface); } .btn.x { background: var(--wzl-accent); }`;
    expect(readsWith(css, '<div class="pane"><button class="btn x" id="t">b</button></div>')).toEqual(['accent']);
  });

  it('lets a longhand after a shorthand win that longhand alone, keeping the shorthand for the rest', () => {
    const css = `.btn { border: 1px solid var(--wzl-border); } .btn.x { border-top-color: var(--wzl-accent); }`;
    expect(readsWith(css, '<div class="pane"><button class="btn x" id="t">b</button></div>')).toEqual(['border', 'accent']);
  });

  const button = '<div class="pane"><button class="btn" id="t">b</button></div>';

  it('keeps the tokens of a shorthand that a longhand in its own rule partly overrides', () => {
    expect(readsWith(`.btn { padding: var(--wzl-space-3); padding-left: 0; }`, button)).toEqual(['space-3']);
    expect(readsWith(`.btn { border: 1px solid var(--wzl-border) !important; border-top: var(--wzl-accent) !important }`, button)).toEqual(['border', 'accent']);
  });

  it('keeps them in a nested rule, a layer, and the declarations after a nested rule, past rules a browser drops', () => {
    const css = `@charset "utf-8"; .x::nonsense { color: red; }
      @layer a { .pane { & .btn { /* ; } */ padding: var(--wzl-space-3); padding-left: 0; } } }
      .btn { --own: { a: b; c: d }; &:hover { color: red; } margin: var(--wzl-space-2); nonsense: 1; margin-top: 0 }`;
    expect(readsWith(css, button)).toEqual(['space-3', 'space-2']);
  });

  it('leaves out a shorthand that longhands in its own rule override whole', () => {
    const css = `.btn { margin: var(--wzl-space-7); margin-block: 0; margin-inline: 0; padding: var(--wzl-space-3); padding-left: 0; }`;
    expect(readsWith(css, button)).toEqual(['space-3']);
  });

  it('never reads the source of a rule a script has rewritten', () => {
    const style = document.createElement('style');
    style.textContent = `.btn { padding: var(--wzl-space-3); padding-left: 0; }`;
    const host = document.createElement('div');
    host.innerHTML = button;
    document.head.append(style);
    document.body.append(host);
    made.push(style, host);
    const rule = style.sheet!.cssRules[0] as CSSStyleRule;
    rule.style.cssText = 'margin: var(--wzl-space-2); margin-left: 0; color: var(--wzl-fg);';
    expect(tokensReadAt(host.querySelector('#t')!, host.querySelector('.pane')!, [style.sheet!])).toEqual(['fg']);
  });

  it("reads a linked sheet's source, and that of one it imports, once they are fetched", async () => {
    const url = (css: string) => URL.createObjectURL(new Blob([css], { type: 'text/css' }));
    const inner = url(`.btn { margin: var(--wzl-space-2); margin-left: 0; }`);
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url(`@import "${inner}"; .btn { padding: var(--wzl-space-3); padding-left: 0; }`);
    const host = document.createElement('div');
    host.innerHTML = button;
    made.push(link, host);
    await new Promise((done, fail) => {
      link.onload = done;
      link.onerror = fail;
      document.head.append(link);
      document.body.append(host);
    });
    await readLinkedSources([link.sheet!]);
    expect(tokensReadAt(host.querySelector('#t')!, host.querySelector('.pane')!, [link.sheet!])).toEqual(['space-2', 'space-3']);
  });

  it('ranks an unlayered normal declaration over a layered one of higher specificity', () => {
    const css = `@layer base { #t { color: var(--wzl-accent); } } .btn { color: var(--wzl-fg); }`;
    expect(readsWith(css, '<div class="pane"><button class="btn" id="t">b</button></div>')).toEqual(['fg']);
  });

  it('reverses layer order for important declarations', () => {
    const css = `@layer a, b;
      @layer b { .btn { color: var(--wzl-fg) !important; } }
      @layer a { .btn { color: var(--wzl-accent) !important; } }
      .btn { color: var(--wzl-danger) !important; }`;
    expect(readsWith(css, '<div class="pane"><button class="btn" id="t">b</button></div>')).toEqual(['accent']);
  });

  it('ranks later-declared layers, nested and anonymous ones too, above earlier ones', () => {
    const css = `@layer outer { @layer inner { .btn { color: var(--wzl-accent); } } .btn { color: var(--wzl-fg); } }
      @layer { .btn { border-color: var(--wzl-border); } }
      @layer outer { .btn { border-color: var(--wzl-danger); } }`;
    expect(readsWith(css, '<div class="pane"><button class="btn" id="t">b</button></div>')).toEqual(['fg', 'border']);
  });

  it('matches a nested rule against its parent, and only inside it', () => {
    const css = `.card { & > button { color: var(--wzl-fg); } button { border-color: var(--wzl-accent); } outline-color: var(--wzl-border); }`;
    expect(readsWith(css, '<div class="pane"><div class="card"><button id="t">b</button></div></div>')).toEqual(['fg', 'accent', 'border']);
    expect(readsWith(css, '<div class="pane"><div class="card"></div><button id="t">b</button></div>')).toEqual([]);
  });

  it('weighs a nested rule by its whole selector', () => {
    const css = `#t { color: var(--wzl-danger); } .card { & .btn#t { color: var(--wzl-fg); } }`;
    expect(readsWith(css, '<div class="pane"><div class="card"><button class="btn" id="t">b</button></div></div>')).toEqual(['fg']);
  });

  it('makes a nested branch opening on a combinator relative to its parent though it also names &', () => {
    const css = `.item { + & { margin-top: var(--wzl-space-2); } }`;
    expect(readsWith(css, '<div class="pane"><div class="item"></div><div class="item" id="t">b</div></div>')).toEqual(['space-2']);
  });

  it('leaves an & inside an attribute value as written', () => {
    const css = `.nav { a[href*="a&b"] { color: var(--wzl-accent); } } [title*="x&y"] { border-color: var(--wzl-border); }`;
    expect(readsWith(css, '<div class="pane"><nav class="nav"><a href="/a&b" title="x&y" id="t">b</a></nav></div>')).toEqual(['accent', 'border']);
  });

  it("counts declarations written directly in an @scope for its scoping root", () => {
    const css = `@scope (.card) { color: var(--wzl-fg); }`;
    expect(readsWith(css, '<div class="pane"><div class="card" id="t">b</div></div>')).toEqual(['fg']);
    expect(readsWith(css, '<div class="pane"><div class="other" id="t">b</div></div>')).toEqual([]);
  });

  it('gives an invalid registered token the value it inherits rather than its fallback', () => {
    const css = `@property --wzl-tone { syntax: '<color>'; inherits: true; initial-value: CanvasText; }
      .wrap { --wzl-tone: var(--wzl-accent); }
      .btn { --wzl-tone: var(--unset-here); color: var(--wzl-tone, var(--wzl-fg)); }`;
    expect(readsWith(css, '<div class="pane"><div class="wrap"><button class="btn" id="t">b</button></div></div>')).toEqual(['tone', 'accent']);
  });

  it('lets an unregistered property set to unset inherit, and one holding an invalid value not', () => {
    const html = '<div class="pane"><div class="wrap"><button class="btn" id="t">b</button></div></div>';
    const css = (own: string) => `.wrap { --tone: var(--wzl-accent); } .btn { --tone: ${own}; color: var(--tone, var(--wzl-fg)); }`;
    const set = (own: string) => {
      const reads = readsWith(`.pane { --wzl-accent: rgb(1, 1, 1); --wzl-fg: rgb(2, 2, 2); } ${css(own)}`, html);
      return [getComputedStyle(made.at(-1)!.querySelector('#t')!).color, reads];
    };
    expect(set('unset')).toEqual(['rgb(1, 1, 1)', ['accent']]);
    for (const el of made.splice(0)) el.remove();
    expect(set('var(--nowhere)')).toEqual(['rgb(2, 2, 2)', ['fg']]);
  });

  it('never looks past its own element for a property registered not to inherit', () => {
    const css = `@property --local { syntax: '<color>'; inherits: false; initial-value: red; }
      .wrap { --local: var(--wzl-danger); }
      .btn { border-color: var(--local, var(--wzl-border)); }`;
    expect(readsWith(css, '<div class="pane"><div class="wrap"><button class="btn" id="t">b</button></div></div>')).toEqual([]);
  });

  it('lets a logical longhand and the physical one it sets there displace each other', () => {
    const css = `.btn { width: var(--wzl-space-7); padding-left: var(--wzl-space-3); } .btn.b { inline-size: var(--wzl-space-4); padding-inline-start: var(--wzl-space-5); }`;
    expect(readsWith(css, '<div class="pane"><button class="btn b" id="t">b</button></div>')).toEqual(['space-4', 'space-5']);
  });

  it('maps logical longhands by the element\'s own direction and writing mode', () => {
    const css = `.btn { padding-left: var(--wzl-space-3); padding-right: var(--wzl-space-2); height: var(--wzl-space-7); }
      .btn.b { padding-inline-start: var(--wzl-space-5); inline-size: var(--wzl-space-4); }
      .rtl { direction: rtl; } .vertical { writing-mode: vertical-rl; }`;
    expect(readsWith(css, '<div class="pane"><button class="btn b rtl" id="t">b</button></div>')).toEqual(['space-3', 'space-7', 'space-5', 'space-4']);
    expect(readsWith(css, '<div class="pane"><button class="btn b vertical" id="t">b</button></div>')).toEqual(['space-3', 'space-2', 'space-5', 'space-4']);
  });

  it('lets all: unset displace every declaration it resets', () => {
    const css = `.btn { color: var(--wzl-fg); --own: var(--wzl-accent); border-color: var(--own); } .btn.bare { all: unset; }`;
    expect(readsWith(css, '<div class="pane"><button class="btn bare" id="t">b</button></div>')).toEqual([]);
  });

  it('never matches a top-level & against the clicked element itself', () => {
    expect(readsWith(`& { color: var(--wzl-danger); }`, '<div class="pane"><button id="t">b</button></div>')).toEqual([]);
  });

  it("follows an alias set on the pane, and stops at a token the pane's theme aliases", () => {
    const css = `.pane { --control-fg: var(--wzl-fg); --wzl-surface: var(--wzl-gray-800); } .btn { color: var(--control-fg); background-color: var(--wzl-surface); }`;
    expect(readsWith(css, '<div class="pane"><button class="btn" id="t">b</button></div>')).toEqual(['fg', 'surface']);
  });
});
