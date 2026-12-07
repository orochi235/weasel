import { afterEach, describe, expect, it } from 'vitest';
import { mismatches, rowTexts } from './paramsText';

// jsdom lays nothing out: every box gets the size given here, or a readable default.
function page(html: string, sizes: Record<string, [number, number]> = {}): HTMLElement {
  document.body.innerHTML = html;
  for (const el of document.body.querySelectorAll('*')) {
    const [width, height] = sizes[el.id] ?? [100, 20];
    el.getBoundingClientRect = () => new DOMRect(0, 0, width, height);
  }
  return document.body;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('rowTexts', () => {
  it('reads a row inside a zero-height box that lets it overflow', () => {
    const root = page('<div id="wrap" style="height: 0"><div><span class="rowLabel">Size</span><span style="font-size: 10px">12</span></div></div>', {
      wrap: [200, 0],
    });
    expect(rowTexts(root).map((r) => r.label)).toEqual(['Size']);
  });

  it('leaves the label out of its own values', () => {
    const root = page('<div><span class="rowLabel" style="font-size: 11px">Size <b style="font-size: 9px">px</b></span><span style="font-size: 12px">12</span></div>');
    expect(rowTexts(root).map((r) => r.values.map((v) => v.text))).toEqual([['12']]);
  });

  it("reads the label's size off its text, not its wrapper", () => {
    const root = page('<div><span class="rowLabel" style="font-size: 13px"><span style="font-size: 11px">Size</span></span><span style="font-size: 13px">12</span></div>');
    expect(mismatches(rowTexts(root))).toEqual(['Size → 12: 13px (label 11px)']);
  });

  it('reads a readout drawn in the label wrapper as a value', () => {
    const root = page(
      '<div><span class="rowLabel" style="font-size: 12px">Gain <em data-row-readout="" style="font-size: 10px">3</em></span></div>',
    );
    expect(rowTexts(root)).toEqual([{ label: 'Gain', labelSize: '12px', values: [{ text: '3', size: '10px' }] }]);
  });

  it("leaves a nested row's label and value to that row", () => {
    const root = page(
      '<div><span class="rowLabel" style="font-size: 13px">Outer</span><div><span class="rowLabel" style="font-size: 11px">Inner</span><span style="font-size: 11px">v</span></div></div>',
    );
    expect(mismatches(rowTexts(root))).toEqual([]);
  });

  it("reads a text control's painted text: its value, else its placeholder, else nothing", () => {
    const root = page(
      '<div><span class="rowLabel">Notes</span><textarea>Notes</textarea><input aria-label="Empty"><input placeholder="Hint"></div>',
    );
    root.querySelector('textarea')!.value = 'Draft';
    expect(rowTexts(root)[0]!.values.map((v) => v.text)).toEqual(['Draft', 'Hint']);
  });
});
