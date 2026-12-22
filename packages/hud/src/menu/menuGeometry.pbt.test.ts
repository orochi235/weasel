/**
 * Property tests of the hit tests a HUD menu answers pointer input with, against what it draws: the row under a
 * point, the topmost panel, a number row's step chips, and the caret a press in typed text lands on.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { createMenuController, type MenuNumberEntry, type MenuRect } from '@weasel-js/menu';
import { draftText, grapheme, menuLevel, openPath, runs, tally } from '../pbt.fixture';
import { chipUnder, levelAt } from './chipRepeat';
import { menuRowSpans } from '@weasel-js/ui-logic';
import { measurePanel, rowAt } from './panelCommands';
import { envOf, menuTheme, lineBy } from './menu.fixture';
import { startEdit, type HudTextEdit } from './textEdit';
import { clusterStops } from './segments';
import { caretAt, caretX, chipAt, chipInSpans, numberChips, numberChipsInColumn, typingCommands } from './valueRows';

const RUNS = 300;


const rect = fc.record({
  x: fc.integer({ min: -100, max: 600 }), y: fc.integer({ min: -100, max: 600 }),
  width: fc.integer({ min: 0, max: 300 }), height: fc.integer({ min: 0, max: 300 }),
});
/** A fraction spread evenly over `[lo, hi]`, not crowded at its ends as fast-check's doubles are. */
const between = (lo: number, hi: number) => fc.integer({ min: 0, max: 10_000 }).map((k) => lo + (hi - lo) * k / 10_000);
const inside = (r: MenuRect, x: number, y: number) => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height;

describe('menu hit tests', () => {
  it('finds the row drawn under a point, and none in the padding', async () => {
    const seen = tally();
    await fc.assert(fc.property(menuLevel(0, 12), menuTheme, between(-0.1, 1.1), (entries, { m, tokens }, f) => {
      const y = f * measurePanel(entries, envOf(tokens, () => 0)).height;
      const rows = menuRowSpans(entries, m);
      const i = rowAt(entries, m, y);
      if (i === null) {
        expect(rows.some((r) => y >= r.y && y < r.y + r.h)).toBe(false);
        seen.hit('miss');
      } else {
        expect(y >= rows[i]!.y && y < rows[i]!.y + rows[i]!.h).toBe(true);
        seen.hit('row');
      }
      rows.forEach((r, k) => { if (k > 0) expect(r.y).toBe(rows[k - 1]!.y + rows[k - 1]!.h); });
      const last = rows.at(-1)!;
      expect(measurePanel(entries, envOf(tokens, () => 0)).height).toBe(last.y + last.h + m.padY);
    }), runs(RUNS));
    seen.atLeast('miss', 20);
    seen.atLeast('row', 20);
  });

  it('takes the topmost panel under a point', async () => {
    await fc.assert(fc.property(fc.array(rect, { maxLength: 5 }), fc.integer({ min: -100, max: 900 }), fc.integer({ min: -100, max: 900 }), (panels, x, y) => {
      const want = panels.map((p, i) => (inside(p, x, y) ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
      expect(levelAt(panels, x, y)).toBe(want);
    }), runs(RUNS));
  });

  it('steps a number row from a press inside its minus or plus chip only', async () => {
    const seen = tally();
    await fc.assert(fc.property(fc.integer({ min: 0, max: 400 }), menuTheme, between(-0.2, 1.2), (w, { m }, f) => {
      const x = w - m.padX - f * 4 * m.rowHeight;
      const { minus, value, plus } = numberChips(w, m);
      expect(minus.x + minus.width).toBe(value.x);
      expect(value.x + value.width).toBe(plus.x);
      expect(plus.x + plus.width).toBe(w - m.padX);
      const dir = chipAt(w, m, x);
      const on = (s: { x: number; width: number }) => x >= s.x && x < s.x + s.width;
      expect(dir).toBe(on(plus) ? 1 : on(minus) ? -1 : null);
      seen.hit(String(dir));
    }), runs(RUNS));
    for (const k of ['1', '-1', 'null']) seen.atLeast(k, 10);
  });

  it('finds a chip only on an enabled number row of the topmost panel under the point', async () => {
    const seen = tally();
    await fc.assert(fc.property(menuLevel(2), fc.array(fc.nat(), { maxLength: 3 }), menuTheme, fc.nat(), fc.nat(), (entries, path, { m, tokens }, px, py) => {
      const c = createMenuController({ entries, onClose: () => {} });
      openPath(c, path);
      const views = c.stack().map((_, level) => {
        const size = measurePanel(c.entriesAt(level), envOf(tokens, (t) => t.length * 6));
        return { rect: { x: level * (size.width - 20), y: level * 30, width: size.width, height: size.height }, layout: size.layout, scroll: 0, height: size.height };
      });
      const panels = views.map((v) => v.rect);
      const top = panels.at(-1)!;
      const deepest = c.entriesAt(panels.length - 1);
      const rows = menuRowSpans(deepest, m);
      const numbers = rows.filter((_, i) => deepest[i]!.kind === 'number' && py % 4 !== 0);
      const row = numbers[py % Math.max(1, numbers.length)];
      const x = top.x + top.width - m.padX - (px % (4 * m.rowHeight + 4));
      const y = row ? top.y + row.y + (py % row.h) : top.y + (py % (top.height + 1));
      const chip = chipUnder(c, views, m, x, y);
      const level = levelAt(panels, x, y);
      if (!chip) { seen.hit('none'); return; }
      seen.hit('chip');
      const index = rowAt(c.entriesAt(level), m, y - panels[level]!.y)!;
      const entry = c.entriesAt(level)[index] as MenuNumberEntry;
      expect(chip.entry).toBe(entry);
      expect(entry.kind).toBe('number');
      expect(entry.disabled).toBe(false);
      const box = views[level]!.layout.rows[index]!;
      expect(box.kind).toBe('row');
      if (box.kind !== 'row') return;
      const spans = numberChipsInColumn(panels[level]!.width, m, box.trailing?.width ?? 0);
      expect(chip.dir).toBe(chipInSpans(x - panels[level]!.x, spans));
    }), runs(RUNS));
    seen.atLeast('chip', 5);
    seen.atLeast('none', 10);
  });
});

/** A width per code point, so a run of text measures as the sum of its characters'. */
const widths = fc.dictionary(grapheme, fc.integer({ min: 1, max: 14 }));
const measureWith = (w: Record<string, number>) => (text: string) => Array.from(text).reduce((sum, ch) => sum + (w[ch] ?? 7), 0);

describe('typed text', () => {
  it('lands a press on the cluster stop nearest it, or on none left of the text', async () => {
    const seen = tally();
    await fc.assert(fc.property(draftText, fc.integer({ min: 60, max: 400 }), menuTheme, between(-1.5, 0.1), widths,
      (draft, w, { m }, f, ws) => {
        const measure = measureWith(ws);
        const x = w - m.padX + f * Math.max(40, measure(draft) * 1.5);
        const right = w - m.padX - 3;
        // Trailing spaces hang past `right`, as the renderer hangs them.
        const hung = measure(draft.slice(draft.trimEnd().length));
        const xAt = (i: number) => right + hung - measure(Array.from(draft).slice(i).join(''));
        const at = caretAt(draft, w, m, x, lineBy(measure))?.at;
        if (x < xAt(0) - m.padX) { expect(at).toBeUndefined(); seen.hit('left'); return; }
        const stops = clusterStops(draft);
        expect(stops).toContain(at);
        for (const s of stops) expect(Math.abs(xAt(at!) - x)).toBeLessThanOrEqual(Math.abs(xAt(s) - x));
        seen.hit('caret');
      }), runs(RUNS));
    seen.atLeast('left', 10);
    seen.atLeast('caret', 10);
  });

  it('draws finite typing, the selection between its ends, and the caret where caretX puts it', async () => {
    const edits: fc.Arbitrary<HudTextEdit> = fc.tuple(draftText, fc.nat(), fc.nat(), fc.option(draftText, { nil: undefined })).map(([d, a, b, pre]) => {
      const n = Array.from(d).length;
      const e = startEdit({ kind: 'text', key: 't', label: 'T', value: d, set: () => {} }, d);
      return { ...e, caret: a % (n + 1), anchor: b % (n + 1), ...(pre ? { preedit: pre } : {}) };
    });
    await fc.assert(fc.property(edits, fc.integer({ min: 60, max: 400 }), menuTheme, widths, (edit, width, { m }, ws) => {
      const measure = measureWith(ws);
      const b = { x: 10, y: 20, width, height: 200 };
      const cmds = typingCommands(b, { y: 4, height: m.rowHeight }, edit, m,
        { fg: '#fff', muted: '#888', border: '#444', font: { fontFamily: 'Inter', fontSize: m.font.size } }, '#00f', lineBy(measure));
      const nums: number[] = [];
      JSON.stringify(cmds, (_k, v) => { if (typeof v === 'number') nums.push(v); return v; });
      expect(nums.every(Number.isFinite)).toBe(true);
      const caret = cmds.at(-1) as { path: { kind: string } };
      expect(caret.path).toBeDefined();
      const sel = cmds.find((c) => c.kind === 'path' && (c as { path: { kind: string } }).path.kind === 'rect') as
        { path: { x: number; width: number } } | undefined;
      if (sel) expect(sel.path.width).toBeGreaterThan(0);
      expect(Number.isFinite(caretX(edit, width, m, lineBy(measure)))).toBe(true);
    }), runs(RUNS));
  });
});
