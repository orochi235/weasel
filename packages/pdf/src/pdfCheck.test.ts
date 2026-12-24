/** The PDF checker against small documents with one fault each. */
import { describe, expect, it } from 'vitest';
import { latin1Bytes } from './latin1';
import { name, type PdfDict, PdfObjects } from './objects';
import { checkPdf } from './pdfCheck.fixture';

/** A one-page file whose content stream is `content`. */
function page(content: string, resources: PdfDict = {}): Uint8Array {
  const objects = new PdfObjects();
  const [root, tree, kid, body] = [objects.alloc(), objects.alloc(), objects.alloc(), objects.alloc()];
  objects.set(root, { Type: name('Catalog'), Pages: tree });
  objects.set(tree, { Type: name('Pages'), Kids: [kid], Count: 1 });
  objects.set(kid, { Type: name('Page'), Parent: tree, MediaBox: [0, 0, 10, 10], Contents: body, Resources: resources });
  objects.stream(body, {}, latin1Bytes(content));
  return objects.serialize(root);
}

const FLAT: PdfDict = { FunctionType: 2, Domain: [0, 1], C0: [0], C1: [1], N: 1 };
const axial = (over: PdfDict = {}): PdfDict => ({ ShadingType: 2, ColorSpace: name('DeviceGray'), Coords: [0, 0, 1, 0], Function: FLAT, ...over });

describe('checkPdf shadings', () => {
  it('checks and counts every shading written inline', () => {
    expect(checkPdf(page('', { Shading: { Sh1: axial(), Sh2: axial() } })).seen.shadings).toBe(2);
    expect(() => checkPdf(page('', { Shading: { Sh1: axial(), Sh2: axial({ Coords: undefined }) } }))).toThrow('axial shading coords');
  });
});

describe('checkPdf text', () => {
  const fonts = { Font: { F1: { Type: name('Font') } } };

  it('refuses text shown with no font set', () => {
    expect(() => checkPdf(page('BT\n[(a)] TJ\nET\n', fonts))).toThrow('no font is set');
    expect(() => checkPdf(page('q\nBT\n/F1 9 Tf\nET\nQ\nBT\n[(a)] TJ\nET\n', fonts))).toThrow('no font is set');
  });

  it('keeps a font across text objects and through a saved state', () => {
    expect(() => checkPdf(page('BT\n/F1 9 Tf\nET\nq\nBT\n[(a)] TJ\nET\nQ\nBT\n[(a)] TJ\nET\n', fonts))).not.toThrow();
  });
});
