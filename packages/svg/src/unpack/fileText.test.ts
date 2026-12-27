import { describe, expect, it } from 'vitest';
import { readFileText } from './fileText';

const file = (bytes: number[], type = 'image/svg+xml') => new File([new Uint8Array(bytes)], 'a.svg', { type });
const latin1 = (s: string) => Array.from(s, (c) => c.charCodeAt(0));

describe('readFileText', () => {
  it('decodes by the encoding the XML declaration names', async () => {
    const text = await readFileText(file(latin1('<?xml version="1.0" encoding="ISO-8859-1"?><svg>Café</svg>')));
    expect(text).toContain('Café');
  });

  it('reads UTF-8 where nothing names an encoding, and a charset the type names over the declaration', async () => {
    const utf8 = Array.from(new TextEncoder().encode('<svg>Café</svg>'));
    expect(await readFileText(file(utf8))).toBe('<svg>Café</svg>');
    const declared = latin1('<?xml version="1.0" encoding="ISO-8859-1"?>');
    expect(await readFileText(file([...declared, ...utf8], 'image/svg+xml; charset=utf-8'))).toContain('Café');
  });

  it('reads UTF-16 with no byte-order mark from the zero beside its first `<`, whatever the declaration says', async () => {
    const utf16le = (s: string) => Array.from(s).flatMap((c) => [c.charCodeAt(0) & 0xff, c.charCodeAt(0) >> 8]);
    const utf16be = (s: string) => Array.from(s).flatMap((c) => [c.charCodeAt(0) >> 8, c.charCodeAt(0) & 0xff]);
    const doc = '<?xml version="1.0" encoding="UTF-16LE"?><svg>Café</svg>';
    expect(await readFileText(file(utf16le(doc)))).toBe(doc);
    expect(await readFileText(file(utf16be('<svg>Café</svg>')))).toBe('<svg>Café</svg>');
  });

  it('ignores a declaration naming UTF-16 in bytes read as ASCII', async () => {
    const text = await readFileText(file(Array.from(new TextEncoder().encode('<?xml version="1.0" encoding="UTF-16"?><svg>Café</svg>'))));
    expect(text).toContain('Café');
  });

  it('takes the declaration where the type names a charset no decoder knows', async () => {
    const text = await readFileText(file(latin1('<?xml version="1.0" encoding="windows-1252"?><svg>Café</svg>'), 'image/svg+xml; charset=x-nonesuch'));
    expect(text).toContain('Café');
  });

  it('keeps a charset the type names over a byte-order mark', async () => {
    const text = await readFileText(file([0xef, 0xbb, 0xbf, ...latin1('<svg>Café</svg>')], 'image/svg+xml; charset=iso-8859-1'));
    expect(text).toContain('Café');
  });

  it('reads the encoding of a declaration padded past its first 256 bytes', async () => {
    const text = await readFileText(file(latin1(`<?xml version="1.0"${' '.repeat(400)}encoding="ISO-8859-1"?><svg>Café</svg>`)));
    expect(text).toContain('Café');
  });

  it('takes the byte order of a charset naming plain UTF-16 from the bytes', async () => {
    const doc = '<svg>Café</svg>';
    const be = Array.from(doc).flatMap((c) => [c.charCodeAt(0) >> 8, c.charCodeAt(0) & 0xff]);
    const le = Array.from(doc).flatMap((c) => [c.charCodeAt(0) & 0xff, c.charCodeAt(0) >> 8]);
    const type = 'image/svg+xml;charset=utf-16';
    expect(await readFileText(file([0xfe, 0xff, ...be], type))).toBe(doc);
    expect(await readFileText(file(be, type))).toBe(doc);
    expect(await readFileText(file([0xff, 0xfe, ...le], type))).toBe(doc);
  });
});
