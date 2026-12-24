/** The PDF fixture reader against files and strings the writer's own classes made, faults put in by hand. */
import { describe, expect, it } from 'vitest';
import { latin1, latin1Bytes } from './latin1';
import { name, PdfObjects, text } from './objects';
import { readPdf, Str, textOf } from './pdfReader.fixture';

/** A file of one catalog, holding `extra` beside its type. */
function file(extra: Record<string, ReturnType<typeof text>> = {}): Uint8Array {
  const objects = new PdfObjects();
  const root = objects.alloc();
  objects.set(root, { Type: name('Catalog'), ...extra });
  return objects.serialize(root);
}

describe('readPdf', () => {
  it('refuses an xref entry whose generation is not the one the writer gives', () => {
    const s = latin1(file());
    expect(() => readPdf(latin1Bytes(s))).not.toThrow();
    expect(() => readPdf(latin1Bytes(s.replace(' 00000 n', ' 00001 n')))).toThrow(/xref entry 1 /);
    expect(() => readPdf(latin1Bytes(s.replace(' 65535 f', ' 00000 f')))).toThrow(/xref entry 0 /);
  });

  it('reads a name of any length', () => {
    const long = 'x'.repeat(300_000);
    expect(readPdf(file({ [long]: text('v') })).objects.get(1)!.value).toHaveProperty(long);
  });

  it('keeps the byte-order mark a name opens with', () => {
    const { value } = readPdf(file({ Layer: text('a'), '\uFEFFLayer': text('b') })).objects.get(1)!;
    expect(Object.keys(value as object)).toEqual(['Type', 'Layer', '\uFEFFLayer']);
  });
});

describe('textOf', () => {
  it('reads a long ASCII string', () => {
    const long = 'a'.repeat(300_000);
    expect(textOf(new Str(latin1Bytes(long), false))).toBe(long);
  });
});
