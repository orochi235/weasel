import { afterEach, describe, expect, it, vi } from 'vitest';
import { documentSheets, tokensReadAt } from './inspect';

describe('tokensReadAt', () => {
  afterEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
  });

  it('skips the rules of a media query the page does not match', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('min-width') }));
    document.head.innerHTML = `<style>
      @media (prefers-color-scheme: dark) { .btn { color: var(--wzl-fg-dark); } }
      @media (min-width: 1px) { .btn { color: var(--wzl-fg-wide); } }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['fg-wide']);
  });

  it('collects the tokens rules matching the element and its ancestors read, up to the pane', () => {
    document.head.innerHTML = `<style>
      .pane { background-color: var(--wzl-surface); }
      .btn { color: var(--wzl-fg); background-color: var(--wzl-accent); }
      .panel { --wzl-local: var(--wzl-gray-100); padding-top: var(--wzl-space-md); }
      .elsewhere { color: var(--wzl-danger); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><div class="panel"><button class="btn"><span id="t">x</span></button></div></div>';
    const target = document.getElementById('t')!;
    const pane = document.querySelector('.pane')!;
    expect(tokensReadAt(target, pane, documentSheets())).toEqual(['fg', 'accent', 'space-md']);
  });

  it('follows a private custom property a real declaration reads to the tokens it holds', () => {
    document.head.innerHTML = `<style>
      .btn { --btn-radius: var(--wzl-button-radius); --btn-unused: var(--wzl-danger); border-radius: var(--btn-radius); }
      .pane .btn { --wzl-fg-muted: var(--wzl-fg-muted-on-accent); color: var(--wzl-fg-muted); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    const target = document.getElementById('t')!;
    expect(tokensReadAt(target, document.querySelector('.pane')!, documentSheets())).toEqual(['button-radius', 'fg-muted', 'fg-muted-on-accent']);
  });

  it('reads a declaration whose string or url holds a semicolon as one value', () => {
    document.head.innerHTML = `<style>
      .btn { content: "a;color:var(--wzl-danger)"; color: var(--wzl-fg); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['fg']);
  });

  it('follows only the custom property declaration the cascade picks for the element that reads it', () => {
    document.head.innerHTML = `<style>
      .btn.ghost { --btn-bg: transparent; }
      .btn { --btn-bg: var(--wzl-accent); background-color: var(--btn-bg); --btn-fg: var(--wzl-fg); color: var(--btn-fg); }
      .panel { --btn-fg: var(--wzl-danger); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><div class="panel"><button class="btn ghost" id="t">x</button></div></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['fg']);
  });

  it('counts a style attribute above every selector, and an important rule above it', () => {
    document.head.innerHTML = `<style>
      #t.btn { color: var(--wzl-danger); background-color: var(--wzl-accent) !important; }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t" style="color: var(--wzl-fg); background-color: var(--wzl-border)">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['accent', 'fg']);
  });

  it('reads a style attribute as the browser parses it: comments dropped, a refused declaration displacing nothing', () => {
    document.head.innerHTML = `<style>
      .btn { color: var(--wzl-danger); border-color: var(--wzl-border); background-color: var(--wzl-accent); outline-color: var(--wzl-fg); }
    </style>`;
    document.body.innerHTML = `<div class="pane"><button class="btn" id="t"
      style="/* first */ color: var(--wzl-fg-strong); /* between */ border-color: var(--wzl-line); background-color: notacolor; content: '/*'; outline-color: 12px">x</button></div>`;
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['accent', 'fg', 'fg-strong', 'line']);
  });

  it("counts an SVG element's presentation attributes, below every stylesheet declaration", () => {
    document.head.innerHTML = `<style>
      @layer base { rect { opacity: var(--wzl-gloss); } }
      :where(rect) { stroke-width: var(--wzl-line-width); }
    </style>`;
    document.body.innerHTML = `<div class="pane" color="var(--wzl-danger)"><svg><g fill="var(--wzl-accent)">
      <rect id="t" stroke="var(--wzl-border)" opacity="var(--wzl-danger)" stroke-width="var(--wzl-danger)" data-x="var(--wzl-danger)" r="var(--wzl-danger)" x="var(--wzl-space-sm)" />
    </g></svg></div>`;
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['gloss', 'line-width', 'border', 'accent', 'space-sm']);
  });

  it('follows a custom property a style attribute sets, on the element or an ancestor', () => {
    document.head.innerHTML = `<style>
      .thumb { width: var(--rp-thumb-size); height: var(--rp-track-height); }
      .slider { --rp-track-height: var(--wzl-danger); }
    </style>`;
    document.body.innerHTML =
      '<div class="pane"><div class="slider" style="--rp-thumb-size: var(--wzl-slider-thumb-size); --rp-track-height: var(--wzl-slider-track-h)"><span class="thumb" id="t">x</span></div></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['slider-thumb-size', 'slider-track-h']);
  });

  it('never lets a container query displace a declaration known to apply, nor counts @starting-style', () => {
    document.head.innerHTML = `<style>
      @container (min-width: 40rem) { .btn { color: var(--wzl-fg-strong); border-color: var(--wzl-border); } }
      .btn { color: var(--wzl-fg); }
      @starting-style { .btn { background-color: var(--wzl-accent); } }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['border', 'fg']);
  });

  it('counts an @scope rule only inside its scope root', () => {
    document.head.innerHTML = `<style>
      @scope (.card) { .btn { color: var(--wzl-fg-card); } }
      @scope (.pane) { .btn { background-color: var(--wzl-accent); } }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['accent']);
  });

  it("counts the target's pseudo-elements, each in its own cascade inheriting from the target", () => {
    document.head.innerHTML = `<style>
      .switch { --thumb: var(--wzl-accent); color: var(--wzl-fg); }
      .switch::before { content: ''; background-color: var(--thumb); color: var(--wzl-fg-muted); }
      .switch:after { content: ''; border-color: var(--wzl-border); }
      .pane::before { color: var(--wzl-danger); }
      .other::before { color: var(--wzl-danger); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><label class="switch" id="t">x</label></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['fg', 'accent', 'fg-muted', 'border']);
  });

  it('counts a ::before or ::after only where it generates a box', () => {
    document.head.innerHTML = `<style>
      .btn::before { content: ''; opacity: var(--wzl-gloss); }
      .btn.ghost::before { display: none; }
      .btn::after { color: var(--wzl-danger); }
      .btn.quiet::after { content: var(--no-glyph, none); }
      .btn.loud::after { content: var(--glyph); }
      .btn::placeholder { color: var(--wzl-fg-muted); }
      @container (min-width: 1px) { .btn.maybe::before { display: none; } }
    </style>`;
    const read = (cls: string) => {
      document.body.innerHTML = `<div class="pane"><button class="${cls}" id="t">x</button></div>`;
      return tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets());
    };
    expect(read('btn')).toEqual(['gloss', 'fg-muted']);
    expect(read('btn ghost')).toEqual(['fg-muted']);
    expect(read('btn maybe')).toEqual(['gloss', 'fg-muted']);
    expect(read('btn quiet')).toEqual(['gloss', 'fg-muted']);
    expect(read('btn loud')).toEqual(['gloss', 'fg-muted']);
  });

  it("reads an imported sheet's rules", () => {
    document.head.innerHTML = `<style>
      @import url("parts.css");
      .btn { background-color: var(--wzl-accent); }
    </style>`;
    // The test DOM loads no imported file, so the imported sheet is filled in by hand.
    const imported = (document.styleSheets[0]!.cssRules[0] as CSSImportRule).styleSheet!;
    imported.insertRule('.btn { color: var(--wzl-fg); }');
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['fg', 'accent']);
  });

  it('lets a later declaration of equal specificity, or an important one, win', () => {
    document.head.innerHTML = `<style>
      .btn { color: var(--wzl-fg) !important; border-color: var(--wzl-border); }
      .btn { color: var(--wzl-danger); border-color: var(--wzl-accent); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['fg', 'accent']);
  });

  it("counts a var()'s fallback only when the token it stands in for is not set", () => {
    document.head.innerHTML = `<style>
      .btn { height: var(--wzl-field-height, var(--wzl-toolbar-height)); --own: 1px; width: var(--own, var(--wzl-space-md)); min-width: var(--gone, var(--wzl-space-sm)); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    const read = (defined: (t: string) => boolean) => tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets(), defined);
    expect(read(() => true)).toEqual(['field-height', 'space-sm']);
    expect(read((t) => t !== 'field-height')).toEqual(['field-height', 'toolbar-height', 'space-sm']);
  });

  it("counts a pseudo-element after a descendant combinator for the descendants, not the ancestor", () => {
    document.head.innerHTML = `<style>
      .preview ::before { content: ''; color: var(--wzl-accent); }
      .preview > ::after { content: ''; border-color: var(--wzl-border); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><div class="preview" id="p"><span id="t">x</span></div></div>';
    const pane = document.querySelector('.pane')!;
    expect(tokensReadAt(document.getElementById('t')!, pane, documentSheets())).toEqual(['accent', 'border']);
    expect(tokensReadAt(document.getElementById('p')!, pane, documentSheets())).toEqual([]);
  });

  it('skips a disabled sheet and one whose media the page does not match', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q !== 'print' }));
    document.head.innerHTML = `<style>.btn { color: var(--wzl-fg); }</style>
      <style media="print">.btn { color: var(--wzl-accent); }</style>
      <style>.btn { color: var(--wzl-danger); }</style>`;
    document.styleSheets[2]!.disabled = true;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['fg']);
  });

  it('reads a var() whose function name is not lowercase', () => {
    document.head.innerHTML = '<style>.btn { color: VAR(--wzl-fg); border-color: Var(--edge, var(--wzl-border)); }</style>';
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['fg', 'border']);
  });

  it('reads var()s by token: never in a comment or a string, nor a function named like one', () => {
    document.head.innerHTML = `<style>
      .btn { --a: var(--wzl-fg) /* was var(--wzl-danger) */; color: var(--a); }
      .btn { --b: /* don't */ var(--wzl-accent) /* can't */; border-color: var(--b); }
      .btn { outline-color: var(/* c */ --wzl-border); background-image: my-var(--wzl-danger); content: "var(--wzl-danger)"; }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['fg', 'accent', 'border']);
  });

  it('reads a custom property whose name has a non-ASCII or escaped character', () => {
    document.head.innerHTML = `<style>
      .btn { --größe: var(--wzl-space-md); width: var(--größe); --gr\\f6 ße2: var(--wzl-space-lg); height: var(--größe2); min-width: var(--fehlt-ö, var(--wzl-space-sm)); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['space-md', 'space-lg', 'space-sm']);
  });

  it('follows an invalid custom property only through the fallback that reads it', () => {
    document.head.innerHTML = `<style>
      .btn { --a: color-mix(in srgb, var(--gone), var(--wzl-fg)); color: var(--a, var(--wzl-danger)); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['danger']);
  });

  it('makes every member of a cycle invalid whatever fallback it writes, and lets a reader outside it fall back', () => {
    document.head.innerHTML = `<style>
      .btn { --a: var(--a, var(--wzl-fg)); color: var(--a, var(--wzl-danger)); }
      .btn { --b: var(--c, var(--wzl-border)); --c: var(--b, var(--wzl-line)); border-color: var(--b, var(--wzl-accent)); }
      .btn { --d: var(--e) var(--f); --e: var(--gone); --f: var(--d, var(--wzl-space-sm)); width: var(--f, var(--wzl-space-md)); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['danger', 'accent', 'space-md']);
  });

  it('gives an invalid registered property its inherited or initial value, as @property says', () => {
    document.head.innerHTML = `<style>
      @property --wzl-tone { syntax: '<color>'; inherits: true; initial-value: CanvasText; }
      @property --local { syntax: '<color>'; inherits: false; initial-value: red; }
      .wrap { --wzl-tone: var(--wzl-accent); --local: var(--wzl-danger); }
      .btn { --wzl-tone: var(--unset-here); color: var(--wzl-tone, var(--wzl-fg)); border-color: var(--local, var(--wzl-border)); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><div class="wrap"><button class="btn" id="t">x</button></div></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['tone', 'accent']);
  });

  it('follows an alias the pane or an ancestor of it sets, but not a token the theme aliases there', () => {
    document.head.innerHTML = `<style>
      .pane { --control-fg: var(--wzl-fg); --wzl-surface: var(--wzl-gray-800); }
      .btn { color: var(--control-fg); background-color: var(--wzl-surface); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><button class="btn" id="t">x</button></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['fg', 'surface']);
  });

  it('follows the fallback of a property set to initial, or to a var() that is itself invalid', () => {
    document.head.innerHTML = `<style>
      .btn { --wzl-tint: initial; color: var(--wzl-tint, var(--wzl-fg)); --a: var(--gone); border-color: var(--a, var(--wzl-border)); }
      .wrap { --b: var(--wzl-accent); }
      .btn { --b: inherit; outline-color: var(--b, var(--wzl-danger)); }
    </style>`;
    document.body.innerHTML = '<div class="pane"><div class="wrap"><button class="btn" id="t">x</button></div></div>';
    expect(tokensReadAt(document.getElementById('t')!, document.querySelector('.pane')!, documentSheets())).toEqual(['tint', 'fg', 'border', 'accent']);
  });
});
