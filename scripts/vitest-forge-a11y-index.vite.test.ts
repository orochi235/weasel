import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createServer } from 'vite';
import { afterEach, describe, expect, it } from 'vitest';
import { A11Y_INDEX, a11yIndex } from './vitest-forge-a11y-index';

let root: string | null = null;

/** A vite root holding `files`, by path from it. */
function project(files: Record<string, string>): string {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-a11y-index-')));
  for (const [path, code] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), code);
  }
  return root;
}

async function served(at: string): Promise<Record<string, { title: string; metaId?: string }>> {
  const server = await createServer({
    root: at,
    configFile: false,
    plugins: [a11yIndex()],
    server: { middlewareMode: true, watch: null },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true },
    logLevel: 'silent',
  });
  try {
    return ((await server.ssrLoadModule(A11Y_INDEX)) as { default: Record<string, { title: string; metaId?: string }> }).default;
  } finally {
    await server.close();
  }
}

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true });
  root = null;
});

describe("the a11y sweep's story index", () => {
  it("gives each ui and labkit story file the workshop's title and meta id, autoTitle's where the meta names none", async () => {
    const at = project({
      'packages/ui/src/widgets/Auto/Auto.stories.tsx': "export default { component: 'button' };\nexport const One = {};\n",
      'packages/labkit/src/ided/Ided.stories.tsx': "export default { title: 'labkit/Ided', id: 'stable-ided' };\nexport const One = {};\n",
      'packages/ui/src/empty/Empty.stories.tsx': 'export default {};\n',
      'packages/hud/src/Other.stories.tsx': "export default { title: 'hud/Other' };\nexport const One = {};\n",
    });
    expect(await served(at)).toEqual({
      'ui/src/widgets/Auto/Auto.stories.tsx': { title: 'widgets/Auto' },
      'labkit/src/ided/Ided.stories.tsx': { title: 'labkit/Ided', metaId: 'stable-ided' },
    });
  }, 30_000);
});
