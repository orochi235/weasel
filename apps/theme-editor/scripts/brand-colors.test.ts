import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COPIC_COLORS } from '../src/palette/copicColors';
import { PALETTE_FILES, copicCodeOrder, decodeEntities, get, parseCopic, parseLego, renderCopic, renderLego, writeTogether } from './brand-colors.mjs';

/**
 * Failures the next `writeTogether` meets, as a full disk or a lock would: `path`, a target whose move into
 * place is refused; `restore`, a target whose backup cannot be moved back; `partial`, a staging write that
 * creates its file and then fails.
 */
const refused = vi.hoisted(() => ({ path: null as string | null, restore: null as string | null, partial: null as string | null }));
vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>();
  return {
    ...fs,
    renameSync: (from: string, to: string) => {
      if (to === refused.path && from.endsWith('.tmp')) throw new Error(`rename to ${to} refused`);
      if (to === refused.restore && from.endsWith('.bak')) throw new Error(`restore of ${to} refused`);
      fs.renameSync(from, to);
    },
    writeFileSync: (path: string, text: string) => {
      if (refused.partial && path.startsWith(`${refused.partial}.`)) {
        fs.writeFileSync(path, text.slice(0, 1));
        throw new Error(`no space left writing ${path}`);
      }
      fs.writeFileSync(path, text);
    },
  };
});

const legoBlock = (name: string, rgb: string, type = 'Solid') =>
  `<article class='set'><a title="${name}"></a><div style="background-color:rgb(${rgb})"></div><a href='/colours/type-${type}'></a></article>`;

describe('parseLego', () => {
  it('keeps solid chromatic colours and sorts them by name', () => {
    const html = legoBlock('Coral', '255,128,102') + legoBlock('Bright Blue', '30,90,168') + legoBlock('Trans Red', '200,0,0', 'Transparent');
    expect(parseLego(html)).toEqual([
      { name: 'Bright Blue', hex: '#1e5aa8' },
      { name: 'Coral', hex: '#ff8066' },
    ]);
  });
});

describe('decodeEntities', () => {
  it('decodes the named, decimal and hex references a title attribute carries', () => {
    expect(decodeEntities('Sand &amp; Blue &#39;Pearl&#x27; &quot;x&quot; caf&#233;')).toBe(`Sand & Blue 'Pearl' "x" café`);
  });

  it('throws on a named reference it has no table for', () => {
    expect(() => decodeEntities('Caf&eacute;')).toThrow(/&eacute;/);
  });

  it('decodes a named reference written in capitals, as HTML allows', () => {
    expect(decodeEntities('Sand &AMP; Blue &QUOT;x&QUOT; &LT;&GT;')).toBe('Sand & Blue "x" <>');
  });

  it('throws its own error on a numeric reference that names no character', () => {
    for (const ref of ['&#x110000;', '&#99999999;', '&#0;', '&#xD800;']) {
      expect(() => decodeEntities(`Blue ${ref}`)).toThrow(/gen-brand-colors: no decoding for &#/);
    }
  });

  it('decodes a LEGO name before deduping and sorting it', () => {
    const html = legoBlock('Sand &amp; Blue', '90,113,132') + legoBlock('Sand & Blue', '90,113,132');
    expect(parseLego(html)).toEqual([{ name: 'Sand & Blue', hex: '#5a7184' }]);
  });
});

describe('parseLego eligibility', () => {
  it('skips an excluded card before decoding its title', () => {
    const html = legoBlock('Pearl Gold&reg;', '170,127,46', 'Pearl') + legoBlock('Coral', '255,128,102');
    expect(parseLego(html)).toEqual([{ name: 'Coral', hex: '#ff8066' }]);
  });

  it('does not take a Solid link from after the card', () => {
    const html =
      legoBlock('Trans Red', '200,0,0', 'Transparent') +
      `<aside><a href='/colours/type-Solid'></a></aside>` +
      legoBlock('Coral', '255,128,102');
    expect(parseLego(html)).toEqual([{ name: 'Coral', hex: '#ff8066' }]);
  });

  it('throws on a card with no closing tag', () => {
    expect(() => parseLego(`<article class='set'><a title="Coral"></a>`)).toThrow(/no <\/article>/);
  });

  it('reads a solid colour written with CSS whitespace', () => {
    const html = `<article class='set'><a title="Coral"></a><div style="background-color: rgb( 255, 128, 102 )"></div><a href='/colours/type-Solid'></a></article>`;
    expect(parseLego(html)).toEqual([{ name: 'Coral', hex: '#ff8066' }]);
  });

  it('throws on a solid card whose colour it cannot read', () => {
    const html = `<article class='set'><a title="Coral"></a><div style="background-color:#ff8066"></div><a href='/colours/type-Solid'></a></article>`;
    expect(() => parseLego(html)).toThrow(/LEGO Coral has no readable rgb\(\) background colour/);
  });

  it('throws on a solid card with no title', () => {
    const html = `<article class='set'><div style="background-color:rgb(255,128,102)"></div><a href='/colours/type-Solid'></a></article>`;
    expect(() => parseLego(html)).toThrow(/solid LEGO colour card has no title/);
  });

  it('prints the rgb() text of a spaced colour with a channel past 255', () => {
    const html = `<article class='set'><a title="Coral"></a><div style="background-color: rgb(256, 128, 102)"></div><a href='/colours/type-Solid'></a></article>`;
    expect(() => parseLego(html)).toThrow(/Coral's colour rgb\(256, 128, 102\) has a channel/);
  });
});

describe('parseLego channels', () => {
  it('throws on an RGB channel past 255 rather than writing a 7-digit hex', () => {
    expect(() => parseLego(legoBlock('Coral', '256,128,102'))).toThrow(/Coral.*rgb\(256,128,102\)/);
  });
});

describe('rendering', () => {
  it('refuses to write an empty LEGO table over the committed one', () => {
    expect(parseLego('<html>Just a moment…</html>')).toEqual([]);
    expect(() => renderLego([])).toThrow(/LEGO gave no rows/);
  });

  it('refuses to write an empty Copic table over the committed one', () => {
    expect(() => renderCopic(parseCopic([]))).toThrow(/Copic gave no rows/);
  });

  it('writes a row per colour', () => {
    expect(renderLego([{ name: 'Coral', hex: '#ff8066' }])).toContain(`{ name: "Coral", hex: '#ff8066' },`);
  });
});

describe('PALETTE_FILES', () => {
  it('names the committed tables wherever the script runs from', () => {
    expect(existsSync(PALETTE_FILES.lego) && existsSync(PALETTE_FILES.copic)).toBe(true);
    expect(PALETTE_FILES.lego).toMatch(/apps\/theme-editor\/src\/palette\/legoColors\.ts$/);
  });
});

describe('parseCopic', () => {
  const marker = { name: 'Frost Blue', number: 'B00', extractedColor: '#C4FAFE' };

  it('lowercases the sampled hex', () => {
    expect(parseCopic([marker])).toEqual([{ name: 'Frost Blue', code: 'B00', hex: '#c4fafe' }]);
  });

  it('throws on a marker with no name rather than writing `name: undefined`', () => {
    expect(() => parseCopic([{ ...marker, name: undefined }])).toThrow(/B00 has no name/);
  });

  it('keeps a marker whose number is 0', () => {
    expect(parseCopic([{ ...marker, number: 0 }])).toEqual([{ name: 'Frost Blue', code: '0', hex: '#c4fafe' }]);
  });

  it('throws on a code that two markers share', () => {
    expect(() => parseCopic([marker, { ...marker, name: 'Other' }])).toThrow(/Copic B00 appears twice/);
  });

  it('throws on a numbered marker with no sampled colour rather than dropping it', () => {
    for (const extractedColor of [undefined, null, '']) {
      expect(() => parseCopic([{ ...marker, extractedColor }])).toThrow(/Copic B00 has no sampled colour/);
    }
  });

  it('passes over a row with no number', () => {
    expect(parseCopic([{ name: 'Blender', extractedColor: '' }, marker])).toEqual([{ name: 'Frost Blue', code: 'B00', hex: '#c4fafe' }]);
  });

  it('throws on a sampled colour that is not a 6-digit hex', () => {
    expect(() => parseCopic([{ ...marker, extractedColor: 'rgb(1,2,3)' }])).toThrow(/B00.*not a #rrggbb hex/);
    expect(() => parseCopic([{ ...marker, extractedColor: '#fff' }])).toThrow(/not a #rrggbb hex/);
  });
});

describe('sorting', () => {
  afterEach(() => vi.restoreAllMocks());

  it("names its locale, so the machine's default cannot reorder the generated file", () => {
    const compare = vi.spyOn(String.prototype, 'localeCompare');
    parseLego(legoBlock('Coral', '255,128,102') + legoBlock('Bright Blue', '30,90,168'));
    parseCopic([
      { name: 'Mint Blue', number: 'B01', extractedColor: '#a5f0fc' },
      { name: 'Frost Blue', number: 'B00', extractedColor: '#c4fafe' },
    ]);
    expect(compare).toHaveBeenCalled();
    for (const call of compare.mock.calls) expect(call[1]).toBe('en');
  });
});

describe('copicCodeOrder', () => {
  it('runs each family palest first, the zero tiers before 01', () => {
    const codes = ['B01', 'B00', 'B0000', 'B000', 'BG01', 'C-1', 'C-0', 'C-00', 'C-10', 'B12', '0', '100'];
    expect(codes.sort(copicCodeOrder)).toEqual(['0', '100', 'B0000', 'B000', 'B00', 'B01', 'B12', 'BG01', 'C-00', 'C-0', 'C-1', 'C-10']);
  });

  it('is the order the committed table is in', () => {
    const codes = COPIC_COLORS.map((c) => c.code);
    expect(codes).toEqual([...codes].sort(copicCodeOrder));
  });
});

describe('get', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('gives up on a source that never answers', async () => {
    vi.stubGlobal('fetch', (_url: string, init: RequestInit) => new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(init.signal?.reason))));
    await expect(get('https://example.test/', {}, 10)).rejects.toThrow(/gen-brand-colors: https:\/\/example.test\/ gave no answer in 10 ms/);
  });

  const hanging = (_url: string, init: RequestInit) =>
    new Promise((_, reject) => {
      if (init.signal?.aborted) reject(init.signal.reason);
      init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
    });

  it("rejects with the caller's reason when the caller aborts before the timeout", async () => {
    vi.stubGlobal('fetch', hanging);
    const caller = new AbortController();
    const reason = new Error('caller gave up');
    const pending = get('https://example.test/', { signal: caller.signal }, 10_000);
    caller.abort(reason);
    await expect(pending).rejects.toBe(reason);
  });

  it('rejects at once on a signal that is already aborted', async () => {
    const fetch = vi.fn(hanging);
    vi.stubGlobal('fetch', fetch);
    const reason = new Error('already cancelled');
    await expect(get('https://example.test/', { signal: AbortSignal.abort(reason) }, 10_000)).rejects.toBe(reason);
  });

  it("does not report a caller's own timeout as this function's", async () => {
    vi.stubGlobal('fetch', hanging);
    await expect(get('https://example.test/', { signal: AbortSignal.timeout(5) }, 10_000)).rejects.toMatchObject({ name: 'TimeoutError' });
  });
});

describe('writeTogether', () => {
  it('leaves every file as it was when one of the writes fails', () => {
    const dir = mkdtempSync(join(tmpdir(), 'brand-colors-'));
    try {
      const lego = join(dir, 'lego.ts');
      writeFileSync(lego, 'old');
      expect(() => writeTogether([[lego, 'new'], [join(dir, 'missing', 'copic.ts'), 'new']])).toThrow();
      expect(readFileSync(lego, 'utf8')).toBe('old');
      expect(readdirSync(dir).sort()).toEqual(['lego.ts']);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it('puts back the targets already moved when a later move fails', () => {
    const dir = mkdtempSync(join(tmpdir(), 'brand-colors-'));
    const lego = join(dir, 'lego.ts');
    const copic = join(dir, 'copic.ts');
    try {
      writeFileSync(lego, 'old');
      writeFileSync(copic, 'old');
      refused.path = copic;
      expect(() => writeTogether([[lego, 'new'], [copic, 'new']])).toThrow(/refused/);
      expect([readFileSync(lego, 'utf8'), readFileSync(copic, 'utf8')]).toEqual(['old', 'old']);
      expect(readdirSync(dir).sort()).toEqual(['copic.ts', 'lego.ts']);
    } finally {
      refused.path = null;
      rmSync(dir, { recursive: true });
    }
  });

  it('removes a staging file whose write created it and then failed', () => {
    const dir = mkdtempSync(join(tmpdir(), 'brand-colors-'));
    const lego = join(dir, 'lego.ts');
    const copic = join(dir, 'copic.ts');
    try {
      writeFileSync(lego, 'old');
      refused.partial = copic;
      expect(() => writeTogether([[lego, 'new'], [copic, 'new']])).toThrow(/no space left/);
      expect(readFileSync(lego, 'utf8')).toBe('old');
      expect(readdirSync(dir).sort()).toEqual(['lego.ts']);
    } finally {
      refused.partial = null;
      rmSync(dir, { recursive: true });
    }
  });

  it('refuses a target that is a directory, touching neither path', () => {
    const dir = mkdtempSync(join(tmpdir(), 'brand-colors-'));
    const lego = join(dir, 'lego.ts');
    const copic = join(dir, 'copic.ts');
    try {
      writeFileSync(lego, 'old');
      mkdirSync(copic);
      expect(() => writeTogether([[lego, 'new'], [copic, 'new']])).toThrow(/copic\.ts exists and is not a regular file/);
      expect(readFileSync(lego, 'utf8')).toBe('old');
      expect(statSync(copic).isDirectory()).toBe(true);
      expect(readdirSync(dir).sort()).toEqual(['copic.ts', 'lego.ts']);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it('still restores the first target and cleans up when the second cannot be restored', () => {
    const dir = mkdtempSync(join(tmpdir(), 'brand-colors-'));
    const lego = join(dir, 'lego.ts');
    const copic = join(dir, 'copic.ts');
    try {
      writeFileSync(lego, 'old');
      writeFileSync(copic, 'old');
      refused.path = copic;
      refused.restore = copic;
      let thrown: unknown;
      try {
        writeTogether([[lego, 'new'], [copic, 'new']]);
      } catch (e) {
        thrown = e;
      }
      expect(thrown).toBeInstanceOf(AggregateError);
      const errors = (thrown as AggregateError).errors as Error[];
      expect(errors[0].message).toMatch(/rename to .*copic\.ts refused/);
      expect(errors[1].message).toMatch(/could not put .*copic\.ts back; its old text is still in .*copic\.ts\.\d+\.bak/);
      expect(readFileSync(lego, 'utf8')).toBe('old');
      const left = readdirSync(dir).sort();
      expect(left.filter((f) => f.endsWith('.tmp'))).toEqual([]);
      expect(left.filter((f) => f.startsWith('copic.ts.') && f.endsWith('.bak'))).toHaveLength(1);
    } finally {
      refused.path = null;
      refused.restore = null;
      rmSync(dir, { recursive: true });
    }
  });

  it('writes every file when all succeed', () => {
    const dir = mkdtempSync(join(tmpdir(), 'brand-colors-'));
    try {
      writeTogether([[join(dir, 'a.ts'), 'a'], [join(dir, 'b.ts'), 'b']]);
      expect([readFileSync(join(dir, 'a.ts'), 'utf8'), readFileSync(join(dir, 'b.ts'), 'utf8')]).toEqual(['a', 'b']);
      expect(readdirSync(dir).sort()).toEqual(['a.ts', 'b.ts']);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});
