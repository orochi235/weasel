// @vitest-environment node
import { EventEmitter } from 'node:events';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReadApi } from './apiTable';
import { propControls } from './propControls';

const API: ReadApi = {
  props: [{ name: 'label', type: 'string', required: true }],
  inherited: [],
  ref: null,
  sources: [],
  component: { name: 'Chip', file: '/repo/Chip.ts' },
};

vi.mock('./propTypes.ts', () => ({ createPropReader: async () => ({ read: () => null, api: () => API }) }));

type Hook = (this: unknown, ...args: unknown[]) => unknown;
const hook = (h: unknown) => (typeof h === 'function' ? h : (h as { handler: unknown }).handler) as Hook;

const roots: string[] = [];
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
});
afterEach(() => {
  vi.useRealTimers();
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

/** A dev server that has served one story, with no TypeDoc JSON written yet. */
async function serveStory() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'forge-typedoc-')));
  roots.push(root);
  mkdirSync(join(root, 'dist'));
  const story = join(root, 'Chip.stories.tsx');
  const plugin = propControls(() => [story], () => undefined, { controls: false, api: true });
  hook(plugin.configResolved).call(undefined, { root, command: 'serve' });
  const reloadModule = vi.fn(async () => {});
  const watcher = new EventEmitter();
  hook(plugin.configureServer).call(undefined, {
    environments: { client: { moduleGraph: { getModuleById: (id: string) => ({ id }) }, reloadModule } },
    watcher,
    config: { logger: { error() {} } },
  });
  await hook(plugin.transform).call({ warn() {}, addWatchFile() {} }, '', story);
  return { story, reloadModule, watcher, close: () => hook(plugin.closeServer).call(undefined), json: join(root, 'dist/typedoc.json') };
}

describe('propControls serving', () => {
  it("reloads a story served before TypeDoc's JSON existed once, when the JSON is written", async () => {
    const { story, reloadModule, json } = await serveStory();
    writeFileSync(json, '{}');
    vi.advanceTimersByTime(5000);
    expect(reloadModule).toHaveBeenCalledExactlyOnceWith({ id: story });
  });

  it('stops reloading a story file once it is deleted', async () => {
    const { story, reloadModule, watcher, json } = await serveStory();
    watcher.emit('unlink', story);
    writeFileSync(json, '{}');
    vi.advanceTimersByTime(5000);
    expect(reloadModule).not.toHaveBeenCalled();
  });

  it('stops checking for the JSON when the server closes', async () => {
    const { close } = await serveStory();
    await close();
    expect(vi.getTimerCount()).toBe(0);
  });
});
