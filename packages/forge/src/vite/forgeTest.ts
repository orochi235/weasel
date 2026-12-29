import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { indexStoryResolved } from './indexStory.ts';
import { ownEntries } from './ownEntries.ts';
import { storybookShims } from './storybookShims.ts';
import { isStoryFile } from './storyGlob.ts';
import { posixResolve } from './posixPath.ts';

/** Options for the `forgeTest` vite plugin. */
export interface ForgeTestOptions {
  /** Globs of story files, relative to the vite root. Each matching file becomes a test file. */
  stories: string[];
  /** Path to the frame config module, relative to the vite root; it sets up every story. Optional. */
  frameConfig?: string;
  /** Alias Storybook's runtime modules to forge shims. Default true. */
  storybookShims?: boolean;
}

const TIMEOUT_MS = 15_000;
/** The tag a story runs as a test under, which every story starts with and a `!test` tag removes, as in Storybook. */
const TEST_TAG = 'test';

/** A prefix for the bindings appended to `code`, which no name in it starts with: `__forge`, else `__forge1`, …. */
function freshPrefix(code: string): string {
  let prefix = '__forge';
  for (let n = 1; code.includes(`${prefix}_`); n += 1) prefix = `__forge${n}`;
  return prefix;
}

/**
 * A vite plugin for vitest browser mode: every story in a matching file runs as one test, rendered and played
 * through forge's frame in the test page itself.
 */
export function forgeTest(options: ForgeTestOptions): Plugin[] {
  let root = process.cwd();

  const matches = (id: string): boolean => !id.startsWith('\0') && !id.includes('?') && isStoryFile(root, id, options.stories);

  return [
    ...(options.storybookShims === false ? [] : [storybookShims()]),
    {
      name: 'weaselforge:test',
      enforce: 'pre',
      config(config) {
        const at = resolve(config.root ?? process.cwd());
        const entries = [
          ...options.stories,
          ...(options.frameConfig ? [posixResolve(at, options.frameConfig)] : []),
          ...ownEntries(['test']),
        ];
        return { optimizeDeps: { entries } };
      },
      configResolved(config) {
        root = config.root;
      },
      async transform(code, id) {
        if (!matches(id)) return undefined;
        const { entries } = await indexStoryResolved(
          code,
          id,
          { root, stories: options.stories, tags: [TEST_TAG] },
          async (spec, importer) => (await this.resolve(spec, importer))?.id ?? null,
        );
        const p = freshPrefix(code);
        const title = entries[0]?.title;
        const q = (value: string) => JSON.stringify(value);
        // vitest fails a file that registers no test, so one with no stories to run says so as a skipped test.
        if (title === undefined) {
          const empty = [
            '',
            `import { TestRunner as ${p}_runner, test as ${p}_test } from "vitest";`,
            `if (${p}_runner.getCurrentSuite().file?.filepath === ${q(id)}) ${p}_test.skip("no stories", () => {});`,
          ];
          return { code: `${code}\n${empty.join('\n')}\n`, map: null };
        }
        // The module comes from its own URL at test time: vitest imports a test file with a cache-busting query,
        // so a static self-import would evaluate the file a second time and register every test twice.
        const lines = [
          '',
          `import { TestRunner as ${p}_runner, test as ${p}_test } from "vitest";`,
          `import { runStory as ${p}_runStory } from "@weasel-js/forge/test";`,
          // shell.css draws the story host; frame.css still holds the boundary's fault rule.
          `import "@weasel-js/forge/shell.css";`,
          `import "@weasel-js/forge/frame.css";`,
          ...(options.frameConfig ? [`import ${p}_frame_config from ${q(posixResolve(root, options.frameConfig))};`] : []),
          `const ${p}_file = ${q(id)};`,
          `const ${p}_title = ${q(title)};`,
          `const ${p}_timeout = ${TIMEOUT_MS};`,
          `const ${p}_options = {`,
          `  setup: ${options.frameConfig ? `${p}_frame_config` : 'undefined'},`,
          ...(entries[0]?.metaId === undefined ? [] : [`  metaId: ${q(entries[0].metaId)},`]),
          '};',
          `const ${p}_run = async (exportName, signal) => ${p}_runStory(await import(/* @vite-ignore */ import.meta.url), exportName, ${p}_file, ${p}_title, { ...${p}_options, signal });`,
          // A story file another one imports runs its stories under its own test file only.
          `if (${p}_runner.getCurrentSuite().file?.filepath === ${p}_file) {`,
          // An isolated story asks for a document of its own, which the test page is not; its reason goes in the name.
          ...entries.map((entry) => {
            if (!entry.tags?.includes(TEST_TAG)) return `${p}_test.skip(${q(`${entry.name} (tagged !test)`)}, () => {});`;
            return entry.isolate === undefined
              ? `${p}_test(${q(entry.name)}, ({ signal }) => ${p}_run(${q(entry.exportName)}, signal), ${p}_timeout);`
              : `${p}_test.skip(${q(`${entry.name} (isolated: ${entry.isolate})`)}, () => {});`;
          }),
          '}',
        ];
        return { code: `${code}\n${lines.join('\n')}\n`, map: null };
      },
    },
  ];
}
