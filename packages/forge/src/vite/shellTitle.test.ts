// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Logger } from 'vite';
import { describe, expect, it, vi } from 'vitest';
import { html } from './html';
import { readShellFields, shellAllowOrigins, shellTitle } from './shellTitle';

const FILE = '/repo/forge.shell.tsx';

describe('shellTitle', () => {
  it("reads the title a shell config's default export names, without running it", () => {
    const code = `import { defineShellConfig } from '@weasel-js/forge';\nexport default defineShellConfig({ title: 'Acme workshop', globals: {} });\n`;
    expect(shellTitle(code, FILE)).toBe('Acme workshop');
    expect(shellTitle(`const NAME = 'Acme';\nconst config = { title: NAME };\nexport default config;\n`, FILE)).toBe('Acme');
  });

  it('reads the title through an exported const', () => {
    expect(shellTitle(`export const config = defineShellConfig({ title: 'Kit' });\nexport default config;\n`, FILE)).toBe('Kit');
    expect(shellTitle(`export const title = 'Kit';\nexport default defineShellConfig({ title });\n`, FILE)).toBe('Kit');
  });

  it('reads none from a config that names no title, computes one, or does not parse', () => {
    expect(shellTitle(`export default defineShellConfig({ globals: {} });\n`, FILE)).toBeUndefined();
    expect(shellTitle(`export default defineShellConfig({ title: name() });\n`, FILE)).toBeUndefined();
    expect(shellTitle(`export default {`, FILE)).toBeUndefined();
  });
});

describe('shellAllowOrigins', () => {
  it("reads the origins a shell config's capture.allowOrigins names, as origins, without running it", () => {
    const code = `const FONTS = ['https://fonts.googleapis.com/', 'https://fonts.gstatic.com'] as const;\nexport default defineShellConfig({ capture: { allowOrigins: FONTS } });\n`;
    expect(shellAllowOrigins(code, FILE)).toEqual(['https://fonts.googleapis.com', 'https://fonts.gstatic.com']);
  });

  it('reads the list through an exported const', () => {
    const code = `export const config = defineShellConfig({ capture: { allowOrigins: ['https://fonts.gstatic.com'] } });\nexport default config;\n`;
    expect(shellAllowOrigins(code, FILE)).toEqual(['https://fonts.gstatic.com']);
  });

  it('reads none from a config with no list or one that does not parse, and skips a computed entry or one that is no URL', () => {
    expect(shellAllowOrigins(`export default defineShellConfig({ title: 'A' });\n`, FILE)).toEqual([]);
    expect(
      shellAllowOrigins(`export default defineShellConfig({ capture: { allowOrigins: [host(), 'not a url', 'https://ok.example'] } });\n`, FILE),
    ).toEqual(['https://ok.example']);
    expect(shellAllowOrigins(`export default {`, FILE)).toEqual([]);
  });

  it('reads the origins a spread of a readable list adds', () => {
    const code = `const fonts = ['https://fonts.gstatic.com'] as const;\nexport default defineShellConfig({ capture: { allowOrigins: [...fonts, 'https://fonts.googleapis.com'] } });\n`;
    const dropped = vi.fn();
    expect(shellAllowOrigins(code, FILE, dropped)).toEqual(['https://fonts.gstatic.com', 'https://fonts.googleapis.com']);
    expect(dropped).not.toHaveBeenCalled();
  });

  it('hands a list it cannot read to `dropped` whole, as its source text', () => {
    const dropped = vi.fn();
    const code = `export default defineShellConfig({ capture: { allowOrigins: ['https://fonts.gstatic.com'].concat(extra) } });\n`;
    expect(shellAllowOrigins(code, FILE, dropped)).toEqual([]);
    expect(dropped.mock.calls).toEqual([["['https://fonts.gstatic.com'].concat(extra)", true]]);
    const spread = vi.fn();
    expect(shellAllowOrigins(`export default { capture: { allowOrigins: [...extra, 'https://ok.example'] } };\n`, FILE, spread)).toEqual([
      'https://ok.example',
    ]);
    expect(spread.mock.calls).toEqual([['extra', true]]);
  });

  it('hands each entry it leaves out to `dropped`, as its source text', () => {
    const dropped = vi.fn();
    const code = `export default defineShellConfig({ capture: { allowOrigins: [host(), 'fonts.gstatic.com', 'https://ok.example'] } });\n`;
    expect(shellAllowOrigins(code, FILE, dropped)).toEqual(['https://ok.example']);
    expect(dropped.mock.calls).toEqual([['host()', false], ["'fonts.gstatic.com'", false]]);
  });
});

describe('readShellFields', () => {
  it('warns again of a dropped origin a removed config brings back', () => {
    const dir = mkdtempSync(join(tmpdir(), 'forge-shell-'));
    try {
      const file = join(dir, 'forge.shell.ts');
      const code = `export default defineShellConfig({ capture: { allowOrigins: ['fonts.gstatic.com'] } });\n`;
      const warn = vi.fn();
      const logger = { warn } as unknown as Logger;
      writeFileSync(file, code);
      readShellFields(file, logger);
      rmSync(file);
      readShellFields(file, logger);
      writeFileSync(file, code);
      readShellFields(file, logger);
      expect(warn).toHaveBeenCalledTimes(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('html', () => {
  it('titles the document as given, escaped, and as weaselforge by default', () => {
    expect(html('shell-entry.js')).toContain('<title>weaselforge</title>');
    expect(html('shell-entry.js', 'serve', 'A & B <lab>')).toContain('<title>A &amp; B &lt;lab&gt;</title>');
  });
});
