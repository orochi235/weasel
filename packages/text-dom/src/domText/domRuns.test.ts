import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  runsToDom, domToRuns, charOffsetToDomPosition, domPositionToCharOffset, normalizeSmallCaps,
  SMALL_CAPS_SCALE_PROPERTY, appendOverlayText,
} from './domRuns';
import { DEFAULT_TEXT_STYLE, scriptMetricsFor, SMALL_CAPS_SCALE, type StyledRun } from '@weasel-js/text';
import type { ScreenLength } from '@weasel-js/paint';

describe('runsToDom', () => {
  let parent: HTMLDivElement;
  beforeEach(() => {
    parent = document.createElement('div');
    document.body.appendChild(parent);
  });

  it('emits one styled span per run with data-run marker', () => {
    const runs: StyledRun[] = [
      { text: 'plain ' },
      { text: 'bold', bold: true },
      { text: ' rest' },
    ];
    runsToDom(runs, parent);
    const spans = parent.querySelectorAll('span[data-run]');
    expect(spans).toHaveLength(3);
    expect(spans[0].textContent).toBe('plain ');
    expect(spans[1].textContent).toBe('bold');
    expect((spans[1] as HTMLSpanElement).style.fontWeight).toBe('700');
    expect(spans[2].textContent).toBe(' rest');
  });

  it('applies italic via inline font-style', () => {
    runsToDom([{ text: 'x', italic: true }], parent);
    const span = parent.querySelector('span[data-run]') as HTMLSpanElement;
    expect(span.style.fontStyle).toBe('italic');
  });

  it('applies bold+italic together', () => {
    runsToDom([{ text: 'x', bold: true, italic: true }], parent);
    const span = parent.querySelector('span[data-run]') as HTMLSpanElement;
    expect(span.style.fontWeight).toBe('700');
    expect(span.style.fontStyle).toBe('italic');
  });

  it('applies fontSize / fontFamily / fill overrides', () => {
    runsToDom([{
      text: 'x',
      fontSize: 24,
      fontFamily: 'mono',
      fill: { paint: { kind: 'solid', color: '#ff0000' } },
    }], parent);
    const span = parent.querySelector('span[data-run]') as HTMLSpanElement;
    expect(span.style.fontSize).toBe('24px');
    expect(span.style.fontFamily).toBe('mono');
    expect(span.style.color).toBe('rgb(255, 0, 0)');
  });

  it('carries a gradient or pattern fill through the overlay and back', () => {
    const gradient = {
      kind: 'linear-gradient' as const, from: { x: 0, y: 0 }, to: { x: 1, y: 0 },
      stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }],
    };
    runsToDom([{ text: 'a', fill: { paint: gradient } }, { text: 'b' }], parent);
    const back = domToRuns(parent);
    expect(back).toEqual([{ text: 'a', fill: { paint: gradient } }, { text: 'b' }]);
    // A color set on the span afterward is an edit, and wins.
    const span = parent.querySelector('span[data-run]') as HTMLSpanElement;
    span.removeAttribute('data-fill');
    span.style.color = 'rgb(0, 128, 0)';
    expect(domToRuns(parent)[0].fill).toEqual({ paint: { kind: 'solid', color: 'rgb(0, 128, 0)' } });
  });

  it('keeps a solid fill\'s opacity through the overlay and back, drawing its color at that opacity', () => {
    const fill = { paint: { kind: 'solid' as const, color: '#ff0000', opacity: 0.5 } };
    runsToDom([{ text: 'a', fill }, { text: 'b' }], parent);
    const span = parent.querySelector('span[data-run]') as HTMLSpanElement;
    expect(span.style.color).toBe('rgba(255, 0, 0, 0.5)');
    expect(domToRuns(parent)).toEqual([{ text: 'a', fill }, { text: 'b' }]);
  });

  it('carries a run\'s stroke and turn through the overlay and back, and through text typed into it', () => {
    const stroke = { paint: { kind: 'solid' as const, color: '#00f' }, width: { px: 2 }, dash: [3, 1] };
    runsToDom([{ text: 'ab', stroke, rotate: 30 }, { text: 'c', rotate: 0 }, { text: 'd' }], parent);
    expect(domToRuns(parent)).toEqual([{ text: 'ab', stroke, rotate: 30 }, { text: 'c', rotate: 0 }, { text: 'd' }]);
    const span = parent.querySelector('span[data-run]') as HTMLSpanElement;
    span.firstChild!.textContent = 'aXb';
    expect(domToRuns(parent)[0]).toEqual({ text: 'aXb', stroke, rotate: 30 });
  });

  it('ignores a stroke or fill attribute pasted markup carries that is not JSON', () => {
    parent.innerHTML = '<span data-stroke="{oops" data-fill="nope" data-rotate="x">a</span>';
    expect(domToRuns(parent)).toEqual([{ text: 'a' }]);
  });

  it.each([
    ['5', '[1]'],
    ['"red"', 'true'],
    ['{"paint":5}', '{"paint":null}'],
    ['[]', '{"paint":"red"}'],
  ])('ignores a fill of %s and a stroke of %s, JSON that is neither', (fill, stroke) => {
    const span = document.createElement('span');
    span.setAttribute('data-fill', fill);
    span.setAttribute('data-stroke', stroke);
    span.textContent = 'a';
    parent.replaceChildren(span);
    expect(domToRuns(parent)).toEqual([{ text: 'a' }]);
  });

  it('leaves a fill the CSS color carries off the fill attribute, whatever order its keys are in', () => {
    runsToDom([{ text: 'a', fill: { paint: { color: 'rgb(255, 0, 0)', kind: 'solid' } } }], parent);
    expect(parent.querySelector('span[data-run]')!.hasAttribute('data-fill')).toBe(false);
  });

  it('carries an unfilled run through the overlay and back', () => {
    const runs = [{ text: 'a', fill: null }, { text: 'b' }, { text: 'c', fill: { paint: { kind: 'solid' as const, color: '#ff0000' } } }];
    runsToDom(runs, parent);
    const [a, b] = [...parent.querySelectorAll('span[data-run]')] as HTMLSpanElement[];
    expect(a.getAttribute('data-fill')).toBe('null');
    // Drawn in black, as an unfilled node is: no CSS color leaves it legible.
    expect(a.style.color).toBe('rgb(0, 0, 0)');
    expect(b.hasAttribute('data-fill')).toBe(false);
    const back = domToRuns(parent);
    expect(back[0]).toEqual({ text: 'a', fill: null });
    expect(back[1]).toEqual({ text: 'b' });
    expect(back[2].fill).not.toBeNull();
  });

  it('preserves embedded newlines as literal \\n inside textContent', () => {
    runsToDom([{ text: 'a\nb' }], parent);
    const span = parent.querySelector('span[data-run]') as HTMLSpanElement;
    expect(span.textContent).toBe('a\nb');
  });

  it('replaces existing children of the parent', () => {
    parent.innerHTML = '<p>old</p>';
    runsToDom([{ text: 'new' }], parent);
    expect(parent.querySelectorAll('p')).toHaveLength(0);
    expect(parent.querySelectorAll('span[data-run]')).toHaveLength(1);
  });

  it('renders decoration as inline style, not element wrappers', () => {
    runsToDom([{ text: 'a', underline: true, strikethrough: true }], parent);
    expect(parent.querySelector('u')).toBeNull();
    expect(parent.querySelector('s')).toBeNull();
    expect(parent.firstElementChild).toHaveStyle({ textDecoration: 'underline line-through' });
  });

  it('emits each decoration on its own', () => {
    runsToDom([{ text: 'u', underline: true }, { text: 's', strikethrough: true }], parent);
    const spans = parent.querySelectorAll('span[data-run]');
    expect((spans[0] as HTMLSpanElement).style.textDecoration).toBe('underline');
    expect((spans[1] as HTMLSpanElement).style.textDecoration).toBe('line-through');
  });

  it('leaves text-decoration unset on an undecorated run so the node style shows through', () => {
    runsToDom([{ text: 'a' }], parent);
    const span = parent.querySelector('span[data-run]') as HTMLSpanElement;
    expect(span.style.textDecoration).toBe('');
    expect(span.style.letterSpacing).toBe('');
  });

  it('emits letterSpacing in px', () => {
    runsToDom([{ text: 'a', letterSpacing: 2.5 }], parent);
    const span = parent.querySelector('span[data-run]') as HTMLSpanElement;
    expect(span.style.letterSpacing).toBe('2.5px');
  });

  it('emits an explicit letterSpacing: 0 override rather than dropping it', () => {
    runsToDom([{ text: 'a', letterSpacing: 0 }], parent);
    const span = parent.querySelector('span[data-run]') as HTMLSpanElement;
    expect(span.style.letterSpacing).toBe('0px');
  });

  it('emits negative tracking', () => {
    runsToDom([{ text: 'a', letterSpacing: -1 }], parent);
    const span = parent.querySelector('span[data-run]') as HTMLSpanElement;
    expect(span.style.letterSpacing).toBe('-1px');
  });
});

describe('domToRuns', () => {
  let parent: HTMLDivElement;
  beforeEach(() => {
    parent = document.createElement('div');
    document.body.appendChild(parent);
  });

  it('reads a run\'s family from its attribute, not the face its CSS maps it to', () => {
    runsToDom([{ text: 'a', fontFamily: 'sans-serif' }], parent);
    const span = parent.children[0] as HTMLElement;
    expect(span.getAttribute('data-font-family')).toBe('sans-serif');
    span.style.fontFamily = '"weasel-face-0", sans-serif';
    expect(domToRuns(parent)).toEqual([{ text: 'a', fontFamily: 'sans-serif' }]);
  });

  it('round-trips a numeric weight, including 400 and 700, apart from the bold flag', () => {
    const runs: StyledRun[] = [
      { text: 'a', fontWeight: 300 },
      { text: 'b', fontWeight: 400 },
      { text: 'c', fontWeight: 700 },
      { text: 'd', bold: true },
    ];
    runsToDom(runs, parent);
    expect((parent.children[0] as HTMLElement).style.fontWeight).toBe('300');
    expect(domToRuns(parent)).toEqual(runs);
  });

  it('preserves a regular or custom weight when reading editable HTML', () => {
    parent.innerHTML = '<span style="font-weight: 300">a</span><span style="font-weight: 600">b</span>'
      + '<b>c<span style="font-weight: normal">d</span></b>';
    expect(domToRuns(parent)).toEqual([
      { text: 'a', fontWeight: 300 },
      { text: 'b', fontWeight: 600 },
      { text: 'c', bold: true },
      { text: 'd', fontWeight: 400 },
    ]);
  });

  it('coalesces adjacent identical runs', () => {
    const s1 = document.createElement('span');
    s1.setAttribute('data-run', '');
    s1.style.fontWeight = '700';
    s1.textContent = 'a';
    const s2 = document.createElement('span');
    s2.setAttribute('data-run', '');
    s2.style.fontWeight = '700';
    s2.textContent = 'b';
    parent.append(s1, s2);
    expect(domToRuns(parent)).toEqual([{ text: 'ab', bold: true }]);
  });

  it('treats <br> as a newline character in the preceding run', () => {
    const s = document.createElement('span');
    s.setAttribute('data-run', '');
    s.textContent = 'a';
    parent.append(s, document.createElement('br'));
    const s2 = document.createElement('span');
    s2.setAttribute('data-run', '');
    s2.textContent = 'b';
    parent.append(s2);
    expect(domToRuns(parent)).toEqual([{ text: 'a\nb' }]);
  });

  it('treats <div> boundaries as newlines', () => {
    const d1 = document.createElement('div');
    d1.textContent = 'a';
    const d2 = document.createElement('div');
    d2.textContent = 'b';
    parent.append(d1, d2);
    expect(domToRuns(parent)).toEqual([{ text: 'a\nb' }]);
  });

  it('flattens nested <b> / <strong> / <i> / <em> into bold / italic flags', () => {
    parent.innerHTML = '<b>bold</b><i>it</i><strong>str</strong><em>em</em>';
    expect(domToRuns(parent)).toEqual([
      { text: 'bold', bold: true },
      { text: 'it', italic: true },
      { text: 'str', bold: true },
      { text: 'em', italic: true },
    ]);
  });

  it('returns empty array for empty parent', () => {
    expect(domToRuns(parent)).toEqual([]);
  });

  it('round-trips runsToDom → domToRuns', () => {
    const runs: StyledRun[] = [
      { text: 'plain ' },
      { text: 'bold', bold: true },
      { text: ' both ', italic: true, bold: true },
      { text: 'tail' },
    ];
    runsToDom(runs, parent);
    expect(domToRuns(parent)).toEqual(runs);
  });

  it('reads decoration back off inline text-decoration', () => {
    const span = document.createElement('span');
    span.setAttribute('data-run', '');
    span.style.textDecoration = 'underline line-through';
    span.textContent = 'x';
    parent.append(span);
    expect(domToRuns(parent)).toEqual([{ text: 'x', underline: true, strikethrough: true }]);
  });

  it('accumulates an ancestor decoration with a descendant one', () => {
    // `text-decoration` propagates rather than inherits: a descendant cannot
    // cancel what an ancestor drew, and a browser renders both lines here.
    // Reachable in the overlay — `runsToDom` emits the strikethrough span and
    // an unintercepted Cmd+U supplies the `<u>`.
    const u = document.createElement('u');
    const inner = document.createElement('span');
    inner.style.textDecoration = 'line-through';
    inner.textContent = 'st';
    u.append(inner);
    parent.append(u);
    expect(domToRuns(parent)).toEqual([{ text: 'st', underline: true, strikethrough: true }]);
  });

  it('does not let a descendant text-decoration: none cancel an ancestor decoration', () => {
    const outer = document.createElement('span');
    outer.style.textDecoration = 'underline';
    const inner = document.createElement('span');
    inner.style.textDecoration = 'none';
    inner.textContent = 'x';
    outer.append(inner);
    parent.append(outer);
    expect(domToRuns(parent)).toEqual([{ text: 'x', underline: true }]);
  });

  it('reads text-decoration-line when only the longhand is declared', () => {
    // A block carrying only the longhand serializes the shorthand as '' —
    // the shorthand needs the full set. Pasted HTML routinely looks like this.
    const span = document.createElement('span');
    span.setAttribute('style', 'text-decoration-line: underline line-through');
    span.textContent = 'x';
    parent.append(span);
    expect(domToRuns(parent)).toEqual([{ text: 'x', underline: true, strikethrough: true }]);
  });

  it('flattens <u> / <s> / <strike> wrappers into decoration flags', () => {
    // `<s>` and `<strike>` produce the same style, so they coalesce.
    parent.innerHTML = '<u>un</u><s>st</s><strike>rike</strike><u>u2</u>';
    expect(domToRuns(parent)).toEqual([
      { text: 'un', underline: true },
      { text: 'strike', strikethrough: true },
      { text: 'u2', underline: true },
    ]);
  });

  it('reads letterSpacing back as a number', () => {
    const span = document.createElement('span');
    span.setAttribute('data-run', '');
    span.style.letterSpacing = '3.5px';
    span.textContent = 'x';
    parent.append(span);
    expect(domToRuns(parent)).toEqual([{ text: 'x', letterSpacing: 3.5 }]);
  });

  it('warns on a non-px letter-spacing unit but still parses the numeric value', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const span = document.createElement('span');
      span.setAttribute('style', 'letter-spacing: 0.1em');
      span.textContent = 'x';
      parent.append(span);
      expect(domToRuns(parent)).toEqual([{ text: 'x', letterSpacing: 0.1 }]);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(/letter-spacing.*em/);
    } finally {
      warn.mockRestore();
    }
  });

  it('does not warn on the px unit it emits itself', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      runsToDom([{ text: 'x', letterSpacing: 2 }], parent);
      expect(domToRuns(parent)).toEqual([{ text: 'x', letterSpacing: 2 }]);
      expect(warn).not.toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });

  it('treats letter-spacing: normal as clearing an inherited value', () => {
    const outer = document.createElement('span');
    outer.style.letterSpacing = '4px';
    const inner = document.createElement('span');
    inner.style.letterSpacing = 'normal';
    inner.textContent = 'x';
    outer.append(inner);
    parent.append(outer);
    expect(domToRuns(parent)).toEqual([{ text: 'x', letterSpacing: 0 }]);
  });

  it('ignores the overlay root\'s own letter-spacing (it is screen-scaled, not a run value)', () => {
    // `useTextEdit` sets the node-level tracking on the overlay itself in
    // *screen* px. Reading it back as a run-level value would both scale the
    // world value by the zoom and pin an inherited value onto every run.
    parent.style.letterSpacing = '8px';
    runsToDom([{ text: 'a' }], parent);
    expect(domToRuns(parent)).toEqual([{ text: 'a' }]);
  });
});

describe('domRuns round-trip — decoration and tracking', () => {
  let parent: HTMLDivElement;
  beforeEach(() => {
    parent = document.createElement('div');
    document.body.appendChild(parent);
  });

  it('round-trips textTransform as CSS text-transform, none included', () => {
    const runs: StyledRun[] = [
      { text: 'straße', textTransform: 'uppercase' },
      { text: ' x', textTransform: 'none' },
      { text: ' y', textTransform: 'capitalize' },
    ];
    runsToDom(runs, parent);
    const spans = parent.querySelectorAll<HTMLElement>('span[data-run]');
    expect([...spans].map((el) => el.style.textTransform)).toEqual(['uppercase', 'none', 'capitalize']);
    // The DOM keeps the source text, so caret offsets stay source offsets.
    expect(spans[0].textContent).toBe('straße');
    expect(domToRuns(parent)).toEqual(runs);
  });

  it('reads text-transform on pasted markup as an inherited override', () => {
    parent.innerHTML = '<span style="text-transform: lowercase">a<b>b</b></span><span>c</span>';
    expect(domToRuns(parent)).toEqual([
      { text: 'a', textTransform: 'lowercase' },
      { text: 'b', bold: true, textTransform: 'lowercase' },
      { text: 'c' },
    ]);
  });

  it('normalizes explicit false flags to absent keys', () => {
    // Run-level flags are additive over the node style — a run cannot un-set
    // one — so `false` is not a storable value, it is the absence of the key.
    runsToDom([{ text: 'a', underline: false, strikethrough: false, bold: false }], parent);
    expect(domToRuns(parent)).toEqual([{ text: 'a' }]);
  });

  it('round-trips markup-significant characters verbatim', () => {
    const runs: StyledRun[] = [
      { text: '<b>&amp;</b>', underline: true },
      { text: ' "quoted" & <s> ', letterSpacing: 1 },
    ];
    runsToDom(runs, parent);
    expect(domToRuns(parent)).toEqual(runs);
  });

  it('round-trips the new keys alongside the old ones', () => {
    const runs: StyledRun[] = [
      { text: 'a', bold: true, underline: true },
      {
        text: 'b',
        italic: true,
        strikethrough: true,
        letterSpacing: 3,
        fontSize: 24,
        fontFamily: 'mono',
        fill: { paint: { kind: 'solid', color: 'rgb(255, 0, 0)' } },
      },
      { text: 'c' },
    ];
    runsToDom(runs, parent);
    expect(domToRuns(parent)).toEqual(runs);
  });

  it('round-trips overline, script, baselineShift and fontScale', () => {
    const runs: StyledRun[] = [
      { text: 'H' },
      { text: '2', script: 'sub' },
      { text: 'O, E=mc' },
      { text: '2', script: 'super', overline: true },
      { text: ' raw', baselineShift: -0.25, fontScale: 0.5 },
    ];
    runsToDom(runs, parent);
    expect(domToRuns(parent)).toEqual(runs);
  });

  it('writes a fontScale against the node\'s size, and reads it back exactly', () => {
    const runs: StyledRun[] = [{ text: 'a', fontScale: 0.07 }, { text: 'b', fontScale: 0.29 }, { text: 'c', fontScale: 1.13 }];
    runsToDom(runs, parent);
    expect((parent.firstElementChild as HTMLElement).style.fontSize).toBe('calc(var(--weasel-node-size, 1em) * 0.07)');
    expect(domToRuns(parent)).toEqual(runs);
  });

  it('reads a fontScale, fontSize and letterSpacing back exactly where CSS keeps fewer digits', () => {
    const runs: StyledRun[] = [
      { text: 'a', fontScale: 1 / 3 },
      { text: 'b', fontSize: 13.123456789 },
      { text: 'c', letterSpacing: 0.123456789 },
    ];
    runsToDom(runs, parent);
    // Blink serializes an inline length to about six significant digits.
    const [a, b, c] = [...parent.children] as HTMLElement[];
    a.style.fontSize = '33.3333%';
    b.style.fontSize = '13.1235px';
    c.style.letterSpacing = '0.123457px';
    expect(domToRuns(parent)).toEqual(runs);
  });

  it('round-trips a screen-pixel fontSize and letterSpacing, drawn at the overlay\'s zoom', () => {
    const runs: StyledRun[] = [
      { text: 'a', fontSize: { px: 12 } },
      { text: 'b', letterSpacing: { px: 2 } },
      { text: 'c', fontSize: 30 },
    ];
    runsToDom(runs, parent);
    expect(domToRuns(parent)).toEqual(runs);
    const span = parent.firstElementChild as HTMLElement;
    expect(span.style.fontSize).toBe('calc(12px / var(--weasel-zoom, 1))');
  });

  it('takes an absolute fontSize over fontScale, as resolveRuns does', () => {
    runsToDom([{ text: 'a', fontSize: 24, fontScale: 0.5 }], parent);
    const span = parent.firstElementChild as HTMLElement;
    expect(span.style.fontSize).toBe('24px');
    // The scale rides in an attribute, so an edit keeps it for when the size is cleared.
    expect(domToRuns(parent)).toEqual([{ text: 'a', fontSize: 24, fontScale: 0.5 }]);
  });

  it('reads <sup> and <sub> a browser produced, like <b> and <i>', () => {
    parent.innerHTML = 'x<sup>2</sup> and H<sub>2</sub>O';
    expect(domToRuns(parent)).toEqual([
      { text: 'x' },
      { text: '2', script: 'super' },
      { text: ' and H' },
      { text: '2', script: 'sub' },
      { text: 'O' },
    ]);
  });

  it('sets a script run at its preset size and rise, as the canvas does', () => {
    runsToDom([{ text: 'E' }, { text: '2', script: 'super' }, { text: 'x', script: 'sub', fontScale: 0.5 }], parent);
    const [, sup, sub] = Array.from(parent.children) as HTMLElement[];
    const preset = scriptMetricsFor(DEFAULT_TEXT_STYLE.fontFamily, 400, 'normal');
    const em = (v: string) => parseFloat(/^calc\((-?[\d.e-]+)em - var\(--weasel-node-rise, 0px\)\)$/.exec(v)?.[1] ?? '');
    expect(sup.style.fontSize).toBe(`calc(var(--weasel-node-size, 1em) * ${preset.super.size})`);
    expect(em(sup.style.verticalAlign)).toBeCloseTo(preset.super.shift / preset.super.size, 5);
    expect(sub.style.fontSize).toBe('calc(var(--weasel-node-size, 1em) * 0.5)');
    expect(em(sub.style.verticalAlign)).toBeCloseTo(preset.sub.shift / 0.5, 5);
    expect(domToRuns(parent)).toEqual([
      { text: 'E' }, { text: '2', script: 'super' }, { text: 'x', script: 'sub', fontScale: 0.5 },
    ]);
  });

  it('raises a run with its own size by its baseline shift, a fraction of the node\'s size', () => {
    const rise = (fontSize: ScreenLength) => {
      runsToDom([{ text: 'a', fontSize: 32, baselineShift: 0.25 }], parent, { ...DEFAULT_TEXT_STYLE, fontSize });
      expect(domToRuns(parent)).toEqual([{ text: 'a', fontSize: 32, baselineShift: 0.25 }]);
      return (parent.firstElementChild as HTMLElement).style.verticalAlign;
    };
    expect(rise(20)).toBe('calc(var(--weasel-node-size, 20px) * 0.25 - var(--weasel-node-rise, 0px))');
    expect(rise({ px: 20 })).toBe('calc(var(--weasel-node-size, calc(20px / var(--weasel-zoom, 1))) * 0.25 - var(--weasel-node-rise, 0px))');
  });

  it('raises a run by its baseline shift, a fraction of the node\'s size from the node\'s own baseline', () => {
    runsToDom([{ text: 'a', baselineShift: 0.25 }, { text: 'b', baselineShift: -0.5, fontScale: 0.5 }], parent);
    const [a, b] = Array.from(parent.children) as HTMLElement[];
    expect(a.style.verticalAlign).toBe('calc(var(--weasel-node-size, 1em) * 0.25 - var(--weasel-node-rise, 0px))');
    expect(b.style.verticalAlign).toBe('calc(-1em - var(--weasel-node-rise, 0px))');
    expect(domToRuns(parent)).toEqual([{ text: 'a', baselineShift: 0.25 }, { text: 'b', baselineShift: -0.5, fontScale: 0.5 }]);
  });

  it('does not coalesce two runs that differ only in their baseline', () => {
    runsToDom([{ text: 'a' }, { text: 'b', script: 'super' }], parent);
    expect(domToRuns(parent)).toHaveLength(2);
    runsToDom([{ text: 'a', baselineShift: 0.1 }, { text: 'b', baselineShift: 0.2 }], parent);
    expect(domToRuns(parent)).toHaveLength(2);
  });

  it('is idempotent across a range of shapes', () => {
    const shapes: StyledRun[][] = [
      [{ text: 'plain' }],
      [{ text: 'a', underline: true }, { text: 'b' }],
      [{ text: 'a', strikethrough: true, letterSpacing: 0 }],
      [{ text: 'a\nb', underline: true, letterSpacing: -2 }],
      [{ text: 'a', overline: true }, { text: 'b', script: 'super' }],
      [{ text: 'a', baselineShift: 0, fontScale: 1 }],
      [
        { text: 'a', underline: true },
        { text: 'b', strikethrough: true },
        { text: 'c', letterSpacing: -1.25 },
        { text: 'd', letterSpacing: 0.5 },
      ],
      [
        { text: 'mixed ', bold: true, underline: true },
        { text: 'tail', italic: true, strikethrough: true, letterSpacing: 1.5 },
      ],
    ];
    for (const shape of shapes) {
      runsToDom(shape, parent);
      const once = domToRuns(parent);
      expect(once).toEqual(shape);
      runsToDom(once, parent);
      const twice = domToRuns(parent);
      expect(twice).toEqual(once);
    }
  });
});

describe('charOffsetToDomPosition', () => {
  let parent: HTMLDivElement;
  beforeEach(() => {
    parent = document.createElement('div');
    document.body.appendChild(parent);
  });

  it('returns the first text node and the requested offset for offset within first run', () => {
    runsToDom([{ text: 'hello' }, { text: ' world', bold: true }], parent);
    const pos = charOffsetToDomPosition(parent, 3);
    expect(pos).not.toBeNull();
    expect(pos!.node.nodeType).toBe(Node.TEXT_NODE);
    expect((pos!.node as Text).data).toBe('hello');
    expect(pos!.offset).toBe(3);
  });

  it('advances into the next text node when offset spans run boundaries', () => {
    runsToDom([{ text: 'hello' }, { text: ' world', bold: true }], parent);
    const pos = charOffsetToDomPosition(parent, 7);
    expect(pos!.node.nodeType).toBe(Node.TEXT_NODE);
    expect((pos!.node as Text).data).toBe(' world');
    expect(pos!.offset).toBe(2);
  });

  it('clamps to the end when offset exceeds total length', () => {
    runsToDom([{ text: 'hi' }], parent);
    const pos = charOffsetToDomPosition(parent, 999);
    expect(pos!.node.nodeType).toBe(Node.TEXT_NODE);
    expect(pos!.offset).toBe(2);
  });

  it('returns offset 0 in the parent itself when overlay is empty', () => {
    const pos = charOffsetToDomPosition(parent, 0);
    expect(pos!.node).toBe(parent);
    expect(pos!.offset).toBe(0);
  });
});

describe('domPositionToCharOffset', () => {
  let parent: HTMLDivElement;
  beforeEach(() => {
    parent = document.createElement('div');
    document.body.appendChild(parent);
  });

  it('returns 0 for the start of the first text node', () => {
    runsToDom([{ text: 'abc' }, { text: 'def', bold: true }], parent);
    const textNode = parent.querySelectorAll('span[data-run]')[0].firstChild as Text;
    expect(domPositionToCharOffset(parent, textNode, 0)).toBe(0);
  });

  it('counts characters from preceding text nodes when position is in a later node', () => {
    runsToDom([{ text: 'abc' }, { text: 'def', bold: true }], parent);
    const second = parent.querySelectorAll('span[data-run]')[1].firstChild as Text;
    expect(domPositionToCharOffset(parent, second, 2)).toBe(5);
  });

  it('round-trips char → dom → char', () => {
    runsToDom([{ text: 'hello ' }, { text: 'bold', bold: true }, { text: ' tail' }], parent);
    for (const off of [0, 3, 6, 8, 10, 15]) {
      const pos = charOffsetToDomPosition(parent, off);
      expect(pos).not.toBeNull();
      expect(domPositionToCharOffset(parent, pos!.node, pos!.offset)).toBe(Math.min(off, 15));
    }
  });

  // An element container's offset indexes child nodes, not characters — the
  // shape `Range.selectNodeContents` produces, and so the shape of the
  // select-all caret `useTextEdit` starts an edit with.
  it('reads an element position as the text preceding that child index', () => {
    runsToDom([{ text: 'abc' }, { text: 'def', bold: true }], parent);
    expect(domPositionToCharOffset(parent, parent, 0)).toBe(0);
    expect(domPositionToCharOffset(parent, parent, 1)).toBe(3);
    expect(domPositionToCharOffset(parent, parent, 2)).toBe(6);
  });

  it('clamps an element offset past the last child to the end of the text', () => {
    runsToDom([{ text: 'abc' }], parent);
    expect(domPositionToCharOffset(parent, parent, 99)).toBe(3);
  });

  // Deleting a span's last character can leave its text node behind empty, with the caret in it.
  it('reads a caret in an empty text node as the text before that node', () => {
    runsToDom([{ text: 'abc' }, { text: 'def', bold: true }], parent);
    const empty = document.createTextNode('');
    parent.insertBefore(empty, parent.querySelectorAll('span[data-run]')[1]!);
    expect(domPositionToCharOffset(parent, empty, 0)).toBe(3);
  });

  it('resolves a position inside a run span, not just on the overlay', () => {
    runsToDom([{ text: 'abc' }, { text: 'def', bold: true }], parent);
    const second = parent.querySelectorAll('span[data-run]')[1];
    expect(domPositionToCharOffset(parent, second, 0)).toBe(3);
    expect(domPositionToCharOffset(parent, second, 1)).toBe(6);
  });
});

describe('caret offsets across the breaks a browser or a paste inserts', () => {
  const plain = (el: HTMLElement): string => domToRuns(el).map((r) => r.text).join('');

  function overlayOf(html: string): HTMLDivElement {
    const el = document.createElement('div');
    el.innerHTML = html;
    document.body.appendChild(el);
    return el;
  }

  it('reads a <p> boundary as a newline, as it does a <div>', () => {
    expect(plain(overlayOf('<p>one</p><p>two</p>'))).toBe('one\ntwo');
  });

  it.each([
    ['a <br>', 'ab<br>cd'],
    ['a <div>', 'ab<div>cd</div>'],
    ['a <p>', '<p>ab</p><p>cd</p>'],
  ])('counts %s as the character domToRuns reads it as', (_name, html) => {
    const el = overlayOf(html);
    const text = plain(el);
    expect(text).toBe('ab\ncd');
    // Every offset lands on a position that reads back as itself, and the
    // character after it is the one the text holds there.
    for (let at = 0; at <= text.length; at++) {
      const pos = charOffsetToDomPosition(el, at)!;
      expect(domPositionToCharOffset(el, pos.node, pos.offset)).toBe(at);
    }
    const c = [...el.querySelectorAll('*'), el].flatMap((n) => [...n.childNodes])
      .find((n) => n.nodeType === Node.TEXT_NODE && (n as Text).data === 'cd')!;
    expect(domPositionToCharOffset(el, c, 0)).toBe(3);
    expect(charOffsetToDomPosition(el, 4)).toEqual({ node: c, offset: 1 });
  });

  it('places an offset after a trailing <br>, and reads it back', () => {
    const el = overlayOf('ab<br>');
    expect(plain(el)).toBe('ab\n');
    const pos = charOffsetToDomPosition(el, 3)!;
    expect(pos).toEqual({ node: el, offset: 2 });
    expect(domPositionToCharOffset(el, pos.node, pos.offset)).toBe(3);
    expect(domPositionToCharOffset(el, el, 1)).toBe(2);
  });
});

it('reads a <br> an edit left inside a break stand-in as the line feed it counts for', () => {
  const parent = document.createElement('div');
  parent.innerHTML = '<span data-run="">a<span data-break="2028">\n<br></span>b</span>';
  expect(domToRuns(parent)).toEqual([{ text: 'a\u2028\nb' }]);
  expect(domPositionToCharOffset(parent, parent, 1)).toBe(4);
});

describe('hard line breaks in the overlay', () => {
  const TEXT = 'a\u2028b\u2029c\rd\r\ne\u000bf\u000cg\u0085h\ni';
  let parent: HTMLDivElement;
  beforeEach(() => {
    parent = document.createElement('div');
    document.body.appendChild(parent);
  });

  it('stands a newline in for each break the browser would not break at', () => {
    runsToDom([{ text: TEXT }], parent);
    // LF breaks as it is, and so does a CRLF, whose CR stands in as a character that draws nothing.
    expect(parent.textContent).toBe('a\nb\nc\nd\u200b\ne\nf\ng\nh\ni');
    expect([...parent.querySelectorAll('[data-break]')].map((el) => el.getAttribute('data-break')))
      .toEqual(['2028', '2029', 'd', 'd', 'b', 'c', '85']);
    expect(domToRuns(parent)).toEqual([{ text: TEXT }]);
  });

  it('makes a CR a breaking stand-in once an edit takes the LF after it away', () => {
    runsToDom([{ text: 'a\r\nb' }], parent);
    const run = parent.firstElementChild!;
    (run.lastChild as Text).data = 'b';
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect([...parent.querySelectorAll('[data-break]')].map((el) => el.textContent)).toEqual(['\n']);
    expect(domToRuns(parent)).toEqual([{ text: 'a\rb' }]);
  });

  it('breaks once at a CRLF split across two runs', () => {
    const runs = [{ text: 'a\r', bold: true }, { text: '\nb' }];
    runsToDom(runs, parent);
    expect(parent.querySelectorAll('[data-break]')).toHaveLength(1);
    expect(parent.textContent).toBe('a\u200b\nb');
    expect(domToRuns(parent)).toEqual(runs);
  });

  it('keeps one DOM character per source character, so caret offsets carry over', () => {
    runsToDom([{ text: TEXT }], parent);
    const at = TEXT.indexOf('c');
    const pos = charOffsetToDomPosition(parent, at)!;
    expect(domPositionToCharOffset(parent, pos.node, pos.offset)).toBe(at);
    expect(parent.textContent!.length).toBe(TEXT.length);
  });

  it('keeps text typed into a stand-in, and drops a deleted one', () => {
    const para = document.createElement('span');
    para.setAttribute('data-break', '2029');
    para.textContent = '\nX';
    const gone = document.createElement('span');
    gone.setAttribute('data-break', '2028');
    parent.append('a', para, 'b', gone, 'c');
    expect(domToRuns(parent)).toEqual([{ text: 'a\u2029Xbc' }]);
  });
});

describe('domRuns — small caps', () => {
  let parent: HTMLDivElement;
  beforeEach(() => {
    parent = document.createElement('div');
    document.body.appendChild(parent);
  });

  /** Each child of a run span, as `[text, drawn small]`. */
  const pieces = (span: Element) => [...span.childNodes].map((n) =>
    [n.textContent, n instanceof HTMLElement && n.hasAttribute('data-small-caps')]);

  it('sets lowercase in uppercased pieces at the canvas scale, leaving the text the source', () => {
    runsToDom([{ text: 'Hello World', fontVariantCaps: 'small-caps' }], parent);
    const span = parent.querySelector<HTMLElement>('span[data-run]')!;
    expect(pieces(span)).toEqual([['H', false], ['ello', true], [' W', false], ['orld', true]]);
    expect(span.style.fontVariant).toBe('small-caps');
    // No face is registered, so the run takes the default scale.
    expect(span.style.getPropertyValue(SMALL_CAPS_SCALE_PROPERTY)).toBe(String(SMALL_CAPS_SCALE));
    const small = span.querySelector<HTMLElement>('[data-small-caps]')!;
    expect(small.style.textTransform).toBe('uppercase');
    expect(span.textContent).toBe('Hello World');
  });

  it('round-trips the variant, normal included, and never reads a piece as run styling', () => {
    const runs: StyledRun[] = [
      { text: 'Ab', fontVariantCaps: 'small-caps' },
      { text: 'cd', fontVariantCaps: 'normal' },
    ];
    runsToDom(runs, parent);
    expect(domToRuns(parent)).toEqual(runs);
  });

  it("splits a run that inherits the node variant, without making it the run's own", () => {
    runsToDom([{ text: 'ab' }], parent, { ...DEFAULT_TEXT_STYLE, fontVariantCaps: 'small-caps' });
    const span = parent.querySelector('span[data-run]')!;
    expect(pieces(span)).toEqual([['ab', true]]);
    expect(domToRuns(parent)).toEqual([{ text: 'ab' }]);
  });

  it("shrinks only what the run's transform leaves lowercase", () => {
    runsToDom([{ text: 'ab', fontVariantCaps: 'small-caps', textTransform: 'uppercase' }], parent);
    expect(pieces(parent.querySelector('span[data-run]')!)).toEqual([['ab', false]]);
  });

  it('capitalizes a word split across runs once, as the canvas does, before splitting the pieces', () => {
    const base = { ...DEFAULT_TEXT_STYLE, fontVariantCaps: 'small-caps' as const, textTransform: 'capitalize' as const };
    runsToDom([{ text: 'He' }, { text: 'llo' }], parent, base);
    const [, second] = parent.querySelectorAll('span[data-run]');
    expect(pieces(second)).toEqual([['llo', true]]);
    // The node's own style, as `applyOverlayStyle` dresses the overlay in it.
    parent.style.fontVariant = 'small-caps';
    parent.style.textTransform = 'capitalize';
    expect(normalizeSmallCaps(parent)).toBe(false);
  });

  it('breaks once at a CRLF split across runs when it rewrites a run into pieces', () => {
    parent.style.fontVariant = 'small-caps';
    for (const text of ['a\r', '\nb']) {
      const run = document.createElement('span');
      run.setAttribute('data-run', '');
      run.textContent = text;
      parent.appendChild(run);
    }
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect([...parent.querySelectorAll('[data-break]')].map((el) => el.textContent)).toEqual(['\u200b']);
    expect(domToRuns(parent).map((r) => r.text).join('')).toBe('a\r\nb');
  });

  it('counts overlay text outside a run span in the word a run continues', () => {
    const base = { ...DEFAULT_TEXT_STYLE, fontVariantCaps: 'small-caps' as const, textTransform: 'capitalize' as const };
    runsToDom([{ text: 'He' }, { text: 'llo' }], parent, base);
    const [first, second] = parent.querySelectorAll('span[data-run]');
    first.replaceWith('He');
    parent.style.fontVariant = 'small-caps';
    parent.style.textTransform = 'capitalize';
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect(pieces(second)).toEqual([['llo', true]]);
  });

  it('splits small caps a browser typed outside any run span into pieces at the face\'s scale', () => {
    const base = { ...DEFAULT_TEXT_STYLE, fontVariantCaps: 'small-caps' as const };
    parent.style.fontVariant = 'small-caps';
    parent.textContent = 'Ab';
    expect(normalizeSmallCaps(parent, base)).toBe(true);
    const run = parent.querySelector<HTMLElement>('span[data-run]')!;
    expect(pieces(run)).toEqual([['A', false], ['b', true]]);
    expect(run.style.getPropertyValue(SMALL_CAPS_SCALE_PROPERTY)).not.toBe('');
    expect(domToRuns(parent)).toEqual([{ text: 'Ab' }]);
    expect(normalizeSmallCaps(parent, base)).toBe(false);
  });

  it('makes a CR outside any run span a breaking stand-in once the LF after it is gone', () => {
    appendOverlayText(parent, 'a\r\nb');
    (parent.lastChild as Text).data = 'b';
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect([...parent.querySelectorAll('[data-break]')].map((el) => el.textContent)).toEqual(['\n']);
    expect(domToRuns(parent)).toEqual([{ text: 'a\rb' }]);
  });

  it('reads CSS small caps on pasted markup as the run variant', () => {
    parent.innerHTML = '<span style="font-variant: small-caps">a</span><span>b</span>';
    expect(domToRuns(parent)).toEqual([{ text: 'a', fontVariantCaps: 'small-caps' }, { text: 'b' }]);
  });

  it('re-splits a run after typing leaves a letter in the wrong piece, and only then', () => {
    runsToDom([{ text: 'Ab', fontVariantCaps: 'small-caps' }], parent);
    expect(normalizeSmallCaps(parent)).toBe(false);
    const span = parent.querySelector('span[data-run]')!;
    // Typed: a lowercase x after the A, and a capital Y inside the small piece.
    (span.firstChild as Text).data = 'Ax';
    (span.querySelector('[data-small-caps]')!.firstChild as Text).data = 'bY';
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect(pieces(span)).toEqual([['A', false], ['xb', true], ['Y', false]]);
    expect(domToRuns(parent)).toEqual([{ text: 'AxbY', fontVariantCaps: 'small-caps' }]);
  });

  it('keeps a <br> typed into a small-caps run through a re-split and a flatten', () => {
    runsToDom([{ text: 'Ab', fontVariantCaps: 'small-caps' }], parent);
    const span = parent.querySelector<HTMLElement>('span[data-run]')!;
    span.insertBefore(document.createElement('br'), span.querySelector('[data-small-caps]'));
    (span.firstChild as Text).data = 'Ax';
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect(domToRuns(parent)).toEqual([{ text: 'Ax\nb', fontVariantCaps: 'small-caps' }]);
    span.style.fontVariant = 'normal';
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect(parent.textContent).toBe('Ax\nb');
  });

  it('flattens the pieces of a run that is no longer small caps', () => {
    runsToDom([{ text: 'Ab', fontVariantCaps: 'small-caps' }], parent);
    const span = parent.querySelector<HTMLElement>('span[data-run]')!;
    span.style.fontVariant = 'normal';
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect(pieces(span)).toEqual([['Ab', false]]);
  });

  it('keeps a hard break through its pieces, a re-split and a flatten', () => {
    const text = 'ab\u2028Cd';
    runsToDom([{ text, fontVariantCaps: 'small-caps' }], parent);
    const span = parent.querySelector<HTMLElement>('span[data-run]')!;
    expect(pieces(span)).toEqual([['ab', true], ['\n', false], ['C', false], ['d', true]]);
    expect(normalizeSmallCaps(parent)).toBe(false);
    expect(domToRuns(parent)).toEqual([{ text, fontVariantCaps: 'small-caps' }]);
    // Typed: a lowercase x after the C, outside the small piece.
    (span.lastChild!.previousSibling as Text).data = 'Cx';
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect(domToRuns(parent)).toEqual([{ text: 'ab\u2028Cxd', fontVariantCaps: 'small-caps' }]);
    span.style.fontVariant = 'normal';
    expect(normalizeSmallCaps(parent)).toBe(true);
    expect(span.querySelector('[data-break]')?.getAttribute('data-break')).toBe('2028');
    expect(domToRuns(parent)).toEqual([{ text: 'ab\u2028Cxd', fontVariantCaps: 'normal' }]);
  });
});

it('snaps offsets inside a multi-unit small-caps stand-in to its end', () => {
  const overlay = document.createElement('div');
  runsToDom([{ text: 'ẞ\u0301', fontVariantCaps: 'small-caps', textTransform: 'lowercase' }], overlay);
  for (const [offset, expected] of [[0, 0], [1, 2], [2, 2]]) {
    const point = charOffsetToDomPosition(overlay, offset)!;
    expect(domPositionToCharOffset(overlay, point.node, point.offset)).toBe(expected);
  }
});

it('clamps a saved text position after the text node is shortened', () => {
  const overlay = document.createElement('div');
  const text = document.createTextNode('long');
  overlay.append(text);
  const saved = charOffsetToDomPosition(overlay, 4)!;
  text.data = 'lo';
  expect(domPositionToCharOffset(overlay, saved.node, saved.offset)).toBe(2);
});

it('keeps a surrogate pair in the style of its first code unit', () => {
  const overlay = document.createElement('div');
  runsToDom([{ text: '\uD83C', bold: true }, { text: '\uDDEB🇷' }], overlay);
  expect(domToRuns(overlay)).toEqual([{ text: '🇫', bold: true }, { text: '🇷' }]);
});

it('uses the same editing color for both spellings of an unfilled run', () => {
  const overlay = document.createElement('div');
  overlay.style.color = 'red';
  const runs = [{ text: 'a', fill: null }, { text: 'b', fill: {} }];
  runsToDom(runs, overlay);
  const [first, second] = overlay.querySelectorAll<HTMLElement>('[data-run]');
  expect(first.style.color).toBe('rgb(0, 0, 0)');
  expect(second.style.color).toBe(first.style.color);
  expect(domToRuns(overlay)).toEqual(runs);
});

it('writes inherited script presentation without adding an authored script', () => {
  const overlay = document.createElement('div');
  const run = { text: 'x', fontFamily: 'serif' };
  runsToDom([run], overlay, { ...DEFAULT_TEXT_STYLE, script: 'super' });
  const span = overlay.querySelector<HTMLElement>('[data-run]')!;
  expect(span.style.fontSize).toContain('--weasel-node-size');
  expect(span.style.verticalAlign).toContain('--weasel-node-rise');
  expect(domToRuns(overlay)).toEqual([run]);
});
