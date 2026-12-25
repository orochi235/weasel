/**
 * PROBE (temporary): which zero-width piece makes Chromium hang a `pre` line's trailing white space, as the canvas
 * does. Logs measurements; asserts nothing that would stop the run.
 */
import { afterEach, describe, it } from 'vitest';

let el: HTMLDivElement | null = null;
afterEach(() => { el?.remove(); el = null; });

type Kind = 'none' | 'margin' | 'inlineBlock';

interface Setup { align: 'left' | 'right' | 'center'; dir: 'ltr' | 'rtl' | 'auto'; scale: number; rotate: number }

function build(lines: Array<[ink: string, hang: string]>, kind: Kind, s: Setup, hangSide: Array<'left' | 'right'>): HTMLDivElement {
  el = document.createElement('div');
  el.contentEditable = 'true';
  el.style.cssText = 'position:absolute;left:100px;top:100px;width:max-content;min-width:200px;font:20px Arial;white-space:pre;margin:0;padding:0;tab-size:8;transform-origin:0 0';
  el.style.textAlign = s.align;
  el.style.direction = s.dir === 'auto' ? 'ltr' : s.dir;
  if (s.dir === 'auto') el.style.setProperty('unicode-bidi', 'plaintext');
  const t: string[] = [];
  if (s.rotate) t.push(`rotate(${s.rotate}deg)`);
  if (s.scale !== 1) t.push(`scale(${s.scale})`);
  el.style.transform = t.join(' ');
  lines.forEach(([ink, hang], i) => {
    const run = document.createElement('span');
    run.setAttribute('data-run', '');
    run.append(ink);
    if (hang) {
      if (kind === 'none') run.append(hang);
      else {
        const piece = document.createElement('span');
        piece.setAttribute('data-hang', hangSide[i]);
        piece.textContent = hang;
        if (kind === 'inlineBlock') {
          piece.style.display = 'inline-block';
          piece.style.width = '0';
          piece.style.direction = hangSide[i] === 'left' ? 'rtl' : 'ltr';
        }
        run.append(piece);
      }
    }
    if (i < lines.length - 1) run.append('\n');
    el!.append(run);
  });
  document.body.appendChild(el);
  if (kind === 'margin') {
    // Screen px per local px along the line.
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;left:0;top:0;width:1000px;height:0;';
    el.append(probe);
    const pr = probe.getBoundingClientRect();
    const k = Math.hypot(pr.width, pr.height) / 1000;
    probe.remove();
    for (const piece of Array.from(el.querySelectorAll<HTMLElement>('[data-hang]'))) {
      const r = document.createRange();
      r.selectNodeContents(piece);
      const a = caretCenter(piece.firstChild as Text, 0);
      const b = caretCenter(piece.firstChild as Text, (piece.firstChild as Text).length);
      const w = Math.hypot(b.x - a.x, b.y - a.y) / k;
      piece.dataset.w = String(w);
      if (piece.dataset.hang === 'right') piece.style.marginRight = `${-w}px`;
      else piece.style.marginLeft = `${-w}px`;
    }
  }
  return el;
}

function caretCenter(node: Text, offset: number): { x: number; y: number } {
  const r = document.createRange();
  r.setStart(node, offset);
  r.collapse(true);
  const rect = r.getClientRects()[0] ?? r.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

/** Each line's ink, as screen x extents of its non-space characters, unrotated only. */
function ink(root: HTMLElement): Array<{ left: number; right: number }> {
  const rows = new Map<number, { left: number; right: number }>();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    for (let i = 0; i < n.length; i++) {
      if (/\s/.test(n.data[i]!)) continue;
      range.setStart(n, i);
      range.setEnd(n, i + 1);
      const b = range.getBoundingClientRect();
      const key = Math.round(b.top / 5);
      const row = rows.get(key);
      rows.set(key, row ? { left: Math.min(row.left, b.left), right: Math.max(row.right, b.right) } : { left: b.left, right: b.right });
    }
  }
  return [...rows.entries()].sort(([a], [b]) => a - b).map(([, r]) => r);
}

/** Caret x of each offset through each hang piece (screen). */
function carets(root: HTMLElement): number[][] {
  return Array.from(root.querySelectorAll<HTMLElement>('[data-hang]')).map((p) => {
    const t = p.firstChild as Text;
    const xs: number[] = [];
    for (let i = 0; i <= t.length; i++) xs.push(Math.round(caretCenter(t, i).x * 10) / 10);
    return xs;
  });
}

const HEB = 'שלום';
const TEXTS: Array<[string, Array<[string, string]>]> = [
  ['end spaces', [['Total', '   ']]],
  ['end tab', [['Total', '\t']]],
  ['spaces before break, longest', [['Totals and more', '      '], ['ab', '']]],
  ['short line spaces', [['ab', '   '], ['Totals', '']]],
  ['tab before break', [['Total', '\t'], ['ab', '']]],
  ['several', [['one', '  '], ['two', '   '], ['three', '    ']]],
];
const SETUPS: Array<[string, Setup]> = [
  ['right', { align: 'right', dir: 'ltr', scale: 1, rotate: 0 }],
  ['center', { align: 'center', dir: 'ltr', scale: 1, rotate: 0 }],
  ['right zoom2', { align: 'right', dir: 'ltr', scale: 2, rotate: 0 }],
  ['rtl left', { align: 'left', dir: 'rtl', scale: 1, rotate: 0 }],
  ['rtl center', { align: 'center', dir: 'rtl', scale: 1, rotate: 0 }],
];

const r1 = (n: number) => Math.round(n * 10) / 10;

describe('hang probe', () => {
  for (const [sname, s] of SETUPS) {
    for (const [tname, lines] of TEXTS) {
      it(`${sname} / ${tname}`, () => {
        const sides = lines.map(() => (s.dir === 'rtl' ? 'left' : 'right') as 'left' | 'right');
        const bare = ink(build(lines.map(([i]) => [i, ''] as [string, string]), 'none', s, sides));
        const out: Record<string, unknown> = { bare: bare.map((l) => [r1(l.left), r1(l.right)]) };
        for (const kind of ['none', 'margin', 'inlineBlock'] as const) {
          const root = build(lines, kind, s, sides);
          const got = ink(root);
          out[kind] = {
            delta: got.map((l, i) => [r1(l.left - (bare[i]?.left ?? NaN)), r1(l.right - (bare[i]?.right ?? NaN))]),
            carets: kind === 'none' ? undefined : carets(root),
            w: Array.from(root.querySelectorAll<HTMLElement>('[data-hang]')).map((p) => p.dataset.w && r1(+p.dataset.w)),
            boxW: r1(root.getBoundingClientRect().width),
          };
        }
        console.log(`PROBE ${sname} / ${tname} ${JSON.stringify(out)}`);
      });
    }
  }

  it('auto direction, hebrew paragraph with spaces, aligned right/left', () => {
    for (const align of ['left', 'right'] as const) {
      const s: Setup = { align, dir: 'auto', scale: 1, rotate: 0 };
      const lines: Array<[string, string]> = [[HEB, '   '], ['ab', '  ']];
      const sides: Array<'left' | 'right'> = ['left', 'right'];
      const bare = ink(build(lines.map(([i]) => [i, ''] as [string, string]), 'none', s, sides));
      const out: Record<string, unknown> = { bare: bare.map((l) => [r1(l.left), r1(l.right)]) };
      for (const kind of ['none', 'margin', 'inlineBlock'] as const) {
        const root = build(lines, kind, s, sides);
        const got = ink(root);
        out[kind] = { delta: got.map((l, i) => [r1(l.left - bare[i]!.left), r1(l.right - bare[i]!.right)]), carets: kind === 'none' ? undefined : carets(root) };
      }
      console.log(`PROBE auto ${align} ${JSON.stringify(out)}`);
    }
  });

  it('rotated margin: measured width matches unrotated', () => {
    const lines: Array<[string, string]> = [['Total', '   '], ['ab', '\t']];
    const a = build(lines, 'margin', { align: 'right', dir: 'ltr', scale: 2, rotate: 0 }, ['right', 'right']);
    const wa = Array.from(a.querySelectorAll<HTMLElement>('[data-hang]')).map((p) => r1(+p.dataset.w!));
    const b = build(lines, 'margin', { align: 'right', dir: 'ltr', scale: 2, rotate: 30 }, ['right', 'right']);
    const wb = Array.from(b.querySelectorAll<HTMLElement>('[data-hang]')).map((p) => r1(+p.dataset.w!));
    console.log(`PROBE rotate widths ${JSON.stringify({ wa, wb })}`);
  });

  it('typing into a margin piece in a contenteditable', () => {
    const root = build([['Total', '  ']], 'margin', { align: 'right', dir: 'ltr', scale: 1, rotate: 0 }, ['right']);
    root.focus();
    const t = root.querySelector('[data-hang]')!.firstChild as Text;
    const sel = getSelection()!;
    sel.collapse(t, t.length);
    document.execCommand('insertText', false, ' ');
    const after1 = root.innerHTML;
    document.execCommand('insertText', false, 'x');
    const after2 = root.innerHTML;
    const a = sel.anchorNode;
    console.log(`PROBE typing ${JSON.stringify({ after1, after2, anchor: a?.nodeName, inPiece: a?.parentElement?.hasAttribute('data-hang'), off: sel.anchorOffset })}`);
  });
});
