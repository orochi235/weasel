// @vitest-environment node
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createProjectConfigs } from './tsProjects';

describe('TypeScript project membership', () => {
  let root = '';
  const at = (file: string) => join(root, file);
  const write = (file: string, data: unknown) => writeFileSync(at(file), typeof data === 'string' ? data : JSON.stringify(data));
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('follows nested references and refreshes cached misses without replacing the project', () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-ts-projects-')));
    mkdirSync(at('app'));
    write('tsconfig.json', { files: [], references: [{ path: './solution.json' }] });
    write('solution.json', { files: [], references: [{ path: './app' }] });
    write('app/tsconfig.json', { compilerOptions: { strict: true }, include: ['*.ts'] });
    write('app/existing.ts', 'export {};');
    const projects = createProjectConfigs(ts, root, (options) => options);
    const actual = projects.configFor(at('app/existing.ts'));
    expect(actual.options.strict).toBe(true);
    expect(projects.configFor(at('app/restored.ts'))).not.toBe(actual);
    write('app/restored.ts', 'export {};');
    projects.filesChanged();
    expect(projects.configFor(at('app/restored.ts'))).toBe(actual);
  });

  it('updates top-project ambient files and watches external include directories', () => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-ts-projects-')));
    mkdirSync(at('app'));
    mkdirSync(at('shared'));
    write('app/tsconfig.json', { include: ['*.ts', '../shared/**/*.ts'] });
    write('app/story.ts', 'export {};');
    const watch = vi.fn();
    const projects = createProjectConfigs(ts, at('app'), (options) => options, watch);
    expect(watch).toHaveBeenCalledWith([at('shared')]);
    const actual = projects.configFor(at('app/story.ts'));
    expect(actual.declarations).toEqual([]);
    write('shared/theme.d.ts', "type Theme = 'light' | 'dark';");
    projects.filesChanged();
    expect(projects.configFor(at('app/story.ts'))).toBe(actual);
    expect(actual.declarations).toEqual([at('shared/theme.d.ts')]);
  });
});
