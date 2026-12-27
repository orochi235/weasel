// @vitest-environment node
import { mkdirSync, mkdtempSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPropReader } from './propTypes';

describe('createPropReader project configs', () => {
  let root = '';
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  const project = (files: Record<string, string | object>) => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-prop-projects-')));
    for (const [name, content] of Object.entries(files)) {
      mkdirSync(dirname(join(root, name)), { recursive: true });
      writeFileSync(join(root, name), typeof content === 'string' ? content : JSON.stringify(content));
    }
    return (name: string) => join(root, name);
  };
  const readerFor = async (stories: string[]) => {
    const reader = await createPropReader(root, () => stories);
    if (!reader) throw new Error('typescript did not load');
    return reader;
  };

  it('reads a global type a declaration file the tsconfig includes declares', async () => {
    const at = project({
      'tsconfig.json': { include: ['src'] },
      'src/globals.d.ts': `type Tone = 'quiet' | 'loud';\n`,
      'src/Chip.ts': `export const Chip = (_props: { tone?: Tone }) => null;\n`,
      'src/chip.stories.ts': `import { Chip } from './Chip';\nexport default { component: Chip };\n`,
    });
    const reader = await readerFor([at('src/chip.stories.ts')]);
    expect(reader.read(at('src/chip.stories.ts'))?.argTypes.tone).toEqual({ options: ['quiet', 'loud'] });
  });

  it("reads a story under the options of the referenced project that includes it, as a Vite template's solution config has", async () => {
    const at = project({
      'tsconfig.json': { files: [], references: [{ path: './tsconfig.node.json' }, { path: './tsconfig.app.json' }] },
      'tsconfig.node.json': { include: ['vite.config.ts'] },
      'tsconfig.app.json': { compilerOptions: { paths: { '@/*': ['./src/*'] } }, include: ['src'] },
      'src/components/Chip.ts': `export const Chip = (_props: { on?: boolean }) => null;\n`,
      'src/chip.stories.ts': `import { Chip } from '@/components/Chip';\nexport default { component: Chip };\n`,
    });
    const reader = await readerFor([at('src/chip.stories.ts')]);
    expect(reader.read(at('src/chip.stories.ts'))?.argTypes).toEqual({ on: { control: { type: 'boolean' } } });
  });

  it('reads with the options of a tsconfig edited since the last read', async () => {
    const config = (to: string) => JSON.stringify({ compilerOptions: { paths: { '@lib/*': [`./${to}/*`] } } });
    const at = project({
      'tsconfig.json': config('one'),
      'one/Chip.ts': `export const Chip = (_props: { first?: boolean }) => null;\n`,
      'two/Chip.ts': `export const Chip = (_props: { second?: boolean }) => null;\n`,
      'chip.stories.ts': `import { Chip } from '@lib/Chip';\nexport default { component: Chip };\n`,
    });
    const reader = await readerFor([at('chip.stories.ts')]);
    expect(Object.keys(reader.read(at('chip.stories.ts'))?.argTypes ?? {})).toEqual(['first']);
    writeFileSync(at('tsconfig.json'), config('two'));
    const later = new Date(Date.now() + 5000);
    utimesSync(at('tsconfig.json'), later, later);
    // The story is edited too, as the developer would to force a new transform.
    writeFileSync(at('chip.stories.ts'), `import { Chip } from '@lib/Chip';\nexport default { component: Chip };\n// edited\n`);
    utimesSync(at('chip.stories.ts'), later, later);
    expect(Object.keys(reader.read(at('chip.stories.ts'))?.argTypes ?? {})).toEqual(['second']);
  });

  it('lets go of the files it read under a tsconfig since edited', async () => {
    const at = project({
      'tsconfig.json': { compilerOptions: { target: 'es2022' } },
      'chip.stories.ts': `export default { component: (_props: { on?: boolean }) => null };\n`,
    });
    const tsm = createRequire(import.meta.url)('typescript') as typeof import('typescript');
    const registry = tsm.createDocumentRegistry();
    const acquire = vi.spyOn(registry, 'acquireDocumentWithKey');
    const release = vi.spyOn(registry, 'releaseDocumentWithKey');
    const reader = await createPropReader(root, () => [at('chip.stories.ts')], {}, () => ({ ...tsm, createDocumentRegistry: () => registry }));
    reader?.read(at('chip.stories.ts'));
    const held = acquire.mock.calls.length;
    expect(held).toBeGreaterThan(0);
    writeFileSync(at('tsconfig.json'), JSON.stringify({ compilerOptions: { target: 'es2020' } }));
    const later = new Date(Date.now() + 5000);
    utimesSync(at('tsconfig.json'), later, later);
    reader?.read(at('chip.stories.ts'));
    expect(release).toHaveBeenCalledTimes(held);
  });
});
