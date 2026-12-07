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
});
