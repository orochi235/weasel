import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { demosByPackage, packageDoc, packageInfos } from './vite-package-docs';

const ROOT = resolve(__dirname, '..');

describe('packageInfos, over the real workspace', () => {
  const infos = packageInfos(ROOT);
  const named = (name: string) => infos.find((info) => info.name === name)!;

  it('gives every published package an entry, sorted by name', () => {
    expect(infos.length).toBeGreaterThan(20);
    expect(infos.map((i) => i.name)).toEqual([...infos.map((i) => i.name)].sort((a, b) => a.localeCompare(b)));
    expect(infos.filter((i) => !i.specifier.endsWith(`/${i.name}`) || !i.version)).toEqual([]);
  });

  it('reads the entries a consumer imports from the exports map, the root first', () => {
    const { entries } = named('geom');
    expect(entries[0]).toBe('@weasel-js/geom');
    expect(entries).toContain('@weasel-js/geom/booleans');
  });

  it('names the weasel packages a package depends on', () => {
    expect(named('geom').uses).toEqual([]);
    expect(named('labkit').uses).toContain('core');
  });

  it('finds a guide by its file and titles it from its heading', () => {
    expect(named('geom').guides).toContainEqual({ slug: 'paths', title: 'Working with paths' });
    expect(named('quantity').guides).toEqual([]);
  });

  it('dates each package from the oldest version its changelog has a section for', () => {
    expect(named('core').since).toBe('0.1.0');
    expect(named('symmetry').since).toBe('1.10.1');
  });

  it('points every demo it lists at a file that exists', () => {
    const missing = infos.flatMap((i) => i.demos).filter((path) => !existsSync(resolve(ROOT, path)));
    expect(missing).toEqual([]);
  });
});

describe('demosByPackage and packageDoc, over a workspace made for the test', () => {
  const root = mkdtempSync(join(tmpdir(), 'package-docs-'));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  const write = (path: string, text: string) => {
    mkdirSync(resolve(root, path, '..'), { recursive: true });
    writeFileSync(resolve(root, path), text);
  };
  write('apps/site/demos/BoxDemo.tsx', "import { box } from '@weasel-js/geom/booleans';\nimport { helper } from './boxHelper';\nimport type { Scene } from '@weasel-js/core';\n");
  write('apps/site/demos/boxHelper.ts', "import { undo } from '@weasel-js/history';\nexport const helper = undo;\n");
  write('apps/site/demos/PlainDemo.tsx', "import { useState } from 'react';\n");
  write('packages/geom/README.md', '# @weasel-js/geom\n\nA kernel.\n');
  write('packages/geom/docs/guides/2-curves.md', '# Curves\n\nBend.\n');
  write('packages/geom/docs/guides/1-paths.md', '# Paths\n\n```ts\nline();\n```\n');
  write('packages/geom/docs/notes.md', '# Not a guide\n');

  it('files a demo under each package it or a file beside it imports from, type-only imports included', () => {
    expect([...demosByPackage(root)]).toEqual([
      ['geom', ['apps/site/demos/BoxDemo.tsx']],
      ['core', ['apps/site/demos/BoxDemo.tsx']],
      ['history', ['apps/site/demos/BoxDemo.tsx']],
    ]);
  });

  it('renders the README and each guide without its title, a number prefix ordering but not naming it', () => {
    const doc = packageDoc(root, 'geom');
    expect(doc.readme).toEqual([{ kind: 'html', html: '<p>A kernel.</p>' }]);
    expect(Object.keys(doc.guides)).toEqual(['paths', 'curves']);
    expect(doc.guides.paths).toEqual([{ kind: 'code', code: 'line();', language: 'ts' }]);
  });
});

describe('guide files', () => {
  const root = mkdtempSync(join(tmpdir(), 'package-docs-'));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it('refuses two files that give one guide address, naming both', () => {
    mkdirSync(join(root, 'packages/geom/docs/guides'), { recursive: true });
    writeFileSync(join(root, 'packages/geom/docs/guides/1-setup.md'), '# Setup\n');
    writeFileSync(join(root, 'packages/geom/docs/guides/setup.md'), '# Setup again\n');
    expect(() => packageDoc(root, 'geom')).toThrow(/1-setup\.md.*setup\.md/);
  });
});

describe('the links and headings of a rendered README or guide', () => {
  const html = (blocks: readonly { kind: string; html?: string }[]) => blocks.map((b) => b.html ?? '').join('\n');

  it('sends a sibling package\'s README link to that package\'s page', () => {
    expect(html(packageDoc(ROOT, 'core').readme)).toContain('href="#pkg/export"');
    expect(html(packageDoc(ROOT, 'prefs-schema').readme)).toContain('href="#pkg/prefs"');
  });

  it('sends a same-document section link to its section of the page, which its heading is named for', () => {
    const labkit = html(packageDoc(ROOT, 'labkit').readme);
    expect(labkit).toContain('href="#pkg/labkit/overview/auto"');
    expect(labkit).toContain('id="pkg/labkit/overview/auto"');
  });

  const root = mkdtempSync(join(tmpdir(), 'package-docs-'));
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  const write = (path: string, text: string) => {
    mkdirSync(resolve(root, path, '..'), { recursive: true });
    writeFileSync(resolve(root, path), text);
  };
  write('package.json', JSON.stringify({ repository: { url: 'git+https://github.com/someone/repo.git' } }));
  write('packages/geom/package.json', '{"name":"@weasel-js/geom"}');
  write('packages/hidden/package.json', '{"name":"hidden","private":true}');
  write('packages/hidden/README.md', '# hidden\n');
  write('packages/geom/docs/guides/1-Getting started.md', '# Start\n\n## Setup\n\nSee [paths](2-paths.md#arcs), [setup](#setup).\n');
  write('packages/geom/docs/guides/2-paths.md', '# Paths\n\n## Arcs\n');
  write(
    'packages/geom/README.md',
    [
      '# geom', '', '## Use', '', '## Use', '',
      '[guide](docs/guides/1-Getting%20started.md#setup) [src](src/box.ts?raw#L3) [dir](src/) [hidden](../hidden/README.md)',
      '[root](/CONTRIBUTING.md) [web](https://example.com/a) [mail](mailto:a@b.c) [site](#pkg/core/reference/Box) [up](../../../x.md)',
    ].join('\n'),
  );

  it('addresses a guide, a section in another guide, and any other file on the repository host', () => {
    const doc = packageDoc(root, 'geom');
    const readme = html(doc.readme);
    expect(readme).toContain('href="#pkg/geom/guides/Getting%20started/setup"');
    expect(readme).toContain('href="https://github.com/someone/repo/blob/main/packages/geom/src/box.ts#L3"');
    expect(readme).toContain('href="https://github.com/someone/repo/blob/main/packages/geom/src"');
    expect(readme).toContain('href="https://github.com/someone/repo/blob/main/packages/hidden/README.md"');
    expect(readme).toContain('href="https://github.com/someone/repo/blob/main/CONTRIBUTING.md"');
    expect(html(doc.guides['Getting started']!)).toContain('href="#pkg/geom/guides/paths/arcs"');
    expect(html(doc.guides['Getting started']!)).toContain('href="#pkg/geom/guides/Getting%20started/setup"');
    expect(html(doc.guides['Getting started']!)).toContain('id="pkg/geom/guides/Getting%20started/setup"');
  });

  it('leaves absolute URLs, site addresses, and links out of the repository as written', () => {
    const readme = html(packageDoc(root, 'geom').readme);
    for (const href of ['https://example.com/a', 'mailto:a@b.c', '#pkg/core/reference/Box', '../../../x.md']) {
      expect(readme).toContain(`href="${href}"`);
    }
  });

  it('gives a repeated heading the slug GitHub does', () => {
    const readme = html(packageDoc(root, 'geom').readme);
    expect(readme).toContain('id="pkg/geom/overview/use"');
    expect(readme).toContain('id="pkg/geom/overview/use-1"');
  });
});
