import { fileURLToPath } from 'node:url';
import { alpo } from '@msb235/alpo/vite';
import react from '@vitejs/plugin-react';
import { type AliasOptions, defineConfig, type PluginOption } from 'vite';
import { assertOwnInstall } from '../../scripts/lib/own-install.mjs';
import { LAN_SERVER } from '../../scripts/vite-lan.ts';

const example = process.env.LABKIT_EXAMPLE ?? 'minimal';
const here = fileURLToPath(new URL('.', import.meta.url));

// labkit is a workspace package; the weasel monorepo root is two levels up.
const weaselRoot = fileURLToPath(new URL('../../', import.meta.url)).replace(/\/$/, '');
assertOwnInstall(weaselRoot);

const labkitAlias = {
  '@weasel-js/labkit': fileURLToPath(new URL('./src/index.ts', import.meta.url)),
};

// The examples consume @weasel-js/core from the monorepo, whose runtime
// resolves bare specifiers (`core/...`, `@weasel-js/core-*`) via the shared
// alias map. Reuse it so the examples resolve against source.
async function weaselAlias(): Promise<AliasOptions> {
  const aliasesUrl = new URL(`file://${weaselRoot}/scripts/vite-aliases.ts`);
  const { weaselAliases } = (await import(/* @vite-ignore */ aliasesUrl.href)) as {
    weaselAliases: (root: string) => AliasOptions;
  };
  return weaselAliases(weaselRoot);
}

async function weaselWatch(): Promise<PluginOption> {
  const { devWatch } = (await import(
    /* @vite-ignore */ `file://${weaselRoot}/scripts/vite-watch.ts`
  )) as {
    devWatch: () => PluginOption;
  };
  return devWatch();
}

export default defineConfig(async () => ({
  plugins: [alpo(), react(), await weaselWatch()],
  root: `examples/${example}`,
  resolve: {
    alias: [
      { find: /^@weasel-js\/labkit$/, replacement: labkitAlias['@weasel-js/labkit'] },
      // A subpath entry (`/overview`, `/primitives`) is its directory's index.
      { find: /^@weasel-js\/labkit\/(.*)$/, replacement: `${here}src/$1/index.ts` },
      ...(await weaselAlias()),
    ],
  },
  server: {
    ...LAN_SERVER,
    fs: { allow: [here, weaselRoot] },
  },
}));
