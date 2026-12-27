// @vitest-environment node
import { EventEmitter } from 'node:events';
import { watchFile } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { API_EXPORT } from '../story/api';
import type { ReadApi } from './apiTable';
import { propControls, storyExports } from './propControls';
import { createPropReader, type PropReader } from './propTypes';
import type { TypedocDocs } from './typedoc';

vi.mock('node:fs', async (importOriginal) => ({ ...(await importOriginal<typeof import('node:fs')>()), watchFile: vi.fn(), unwatchFile: vi.fn() }));

vi.mock('./propTypes', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./propTypes')>();
  return { ...actual, createPropReader: vi.fn(actual.createPropReader) };
});

const API: ReadApi = {
  props: [{ name: 'label', type: 'string', required: true }],
  inherited: [],
  ref: null,
  sources: ['/repo/Chip.ts'],
};

const readerOf = (over: Partial<PropReader> = {}): PropReader => ({
  read: () => ({ argTypes: { label: { control: { type: 'text' } } }, sources: ['/repo/ChipProps.ts'] }),
  api: () => API,
  typeRefs: () => [],
  ...over,
});

/** The value of `export const <name> = …;` in `code`, evaluated as the module would; undefined without that export. */
const exported = (code: string, name: string): unknown => {
  const line = code.split('\n').find((l) => l.startsWith(`export const ${name} = `));
  return line === undefined ? undefined : new Function(`return ${line.slice(`export const ${name} = `.length, -1)}`)();
};

describe('storyExports', () => {
  it("appends the component's API to a story module, without its source paths", () => {
    const out = storyExports(readerOf(), '/repo/chip.stories.ts', 'Chip', { controls: true, api: true }, vi.fn());
    expect(exported(out.code, API_EXPORT)).toEqual({ props: API.props, inherited: [], ref: null });
    expect(out.sources).toEqual(['/repo/ChipProps.ts', '/repo/Chip.ts']);
  });

  it("enriches the API from TypeDoc's output, which an edit to must reach the story too", () => {
    const read: ReadApi = { ...API, component: { name: 'Chip', file: '/repo/Chip.ts' } };
    const docs: TypedocDocs = {
      mtime: Number.MAX_SAFE_INTEGER,
      component: () => ({ href: 'https://example.com/#Chip', props: new Map([['label', { description: 'The text.' }]]), members: new Map() }),
    };
    const typedoc = { file: '/repo/dist/typedoc.json', docs: () => docs };
    const out = storyExports(readerOf({ api: () => read }), '/repo/chip.stories.ts', 'Chip', { controls: false, api: true }, vi.fn(), typedoc);
    expect(exported(out.code, API_EXPORT)).toEqual({
      props: [{ name: 'label', type: 'string', required: true, description: 'The text.' }],
      inherited: [],
      ref: null,
      href: 'https://example.com/#Chip',
    });
    expect(out.sources).toEqual(['/repo/Chip.ts', '/repo/dist/typedoc.json']);
  });

  it('leaves a TypeDoc JSON that is not there out of what the story watches', () => {
    const read: ReadApi = { ...API, component: { name: 'Chip', file: '/repo/Chip.ts' } };
    const typedoc = { file: '/repo/dist/typedoc.json', docs: () => null };
    const out = storyExports(readerOf({ api: () => read }), '/repo/chip.stories.ts', 'Chip', { controls: false, api: true }, vi.fn(), typedoc);
    expect(out.sources).toEqual(['/repo/Chip.ts']);
  });

  it('keeps a prop named __proto__ as an own key of what the story module exports', () => {
    const argTypes = JSON.parse('{"__proto__":{"control":{"type":"text"}}}');
    const out = storyExports(readerOf({ read: () => ({ argTypes, sources: [] }) }), '/repo/chip.stories.ts', 'Chip', { controls: true, api: false }, vi.fn());
    const read = exported(out.code, '__forgeArgTypes') as object;
    expect(Object.getPrototypeOf(read)).toBe(Object.prototype);
    expect(Object.getOwnPropertyDescriptor(read, '__proto__')?.value).toEqual({ control: { type: 'text' } });
  });

  it('evaluates in a story module that binds the name JSON itself', () => {
    const out = storyExports(readerOf(), '/repo/json.stories.ts', 'JSON', { controls: true, api: true }, vi.fn());
    const run = new Function('JSON', `${out.code.replaceAll('export const', 'const')}\nreturn [__forgeArgTypes, ${API_EXPORT}];`);
    expect(run(() => null)).toEqual([{ label: { control: { type: 'text' } } }, { props: API.props, inherited: [], ref: null }]);
  });

  it('names the files of a component whose props get no control, so an edit making one editable reaches the story', () => {
    const read = () => ({ argTypes: {}, sources: ['/repo/PickProps.ts'] });
    const out = storyExports(readerOf({ read }), '/repo/pick.stories.ts', 'Pick', { controls: true, api: false }, vi.fn());
    expect(out).toEqual({ code: '', sources: ['/repo/PickProps.ts'] });
  });

  it('passes the fallback name to the reader', () => {
    const api = vi.fn(() => API);
    storyExports(readerOf({ api }), '/repo/chip.stories.ts', 'Chip', { controls: true, api: true }, vi.fn());
    expect(api).toHaveBeenCalledWith('/repo/chip.stories.ts', 'Chip');
  });

  it('exports null when no component is named, so the page can say so', () => {
    const out = storyExports(readerOf({ api: () => null }), '/repo/x.stories.ts', undefined, { controls: true, api: true }, vi.fn());
    expect(exported(out.code, API_EXPORT)).toBeNull();
  });

  it('appends no API when the option is off', () => {
    const out = storyExports(readerOf(), '/repo/chip.stories.ts', 'Chip', { controls: true, api: false }, vi.fn());
    expect(out.code).not.toContain(API_EXPORT);
    expect(out.code).toContain('__forgeArgTypes');
  });

  it('serves a story whose API cannot be read', () => {
    const warn = vi.fn();
    const api = () => {
      throw new Error('boom');
    };
    const out = storyExports(readerOf({ api }), '/repo/chip.stories.ts', 'Chip', { controls: true, api: true }, warn);
    expect(out.code).toContain('__forgeArgTypes');
    expect(out.code).not.toContain(API_EXPORT);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain('/repo/chip.stories.ts');
  });
});

describe('propControls', () => {
  it('warns when the TypeScript reader fails, and builds it again for the next story', async () => {
    vi.mocked(createPropReader).mockRejectedValueOnce(new Error('bad tsconfig')).mockResolvedValueOnce(readerOf());
    const file = '/repo/chip.stories.ts';
    const plugin = propControls(() => [file], () => 'Chip', { controls: true, api: false }, {}, false);
    (plugin.configResolved as (config: { root: string }) => void)({ root: '/repo' });
    const warn = vi.fn();
    const transform = plugin.transform as (this: unknown, code: string, id: string) => Promise<{ code: string } | undefined>;
    const ctx = { warn, addWatchFile: vi.fn() };
    await expect(transform.call(ctx, 'export default {};\n', file)).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('bad tsconfig'));
    const out = await transform.call(ctx, 'export default {};\n', file);
    expect(out?.code).toContain('export default {};');
    expect(createPropReader).toHaveBeenCalledTimes(2);
  });

  it('watches the files read for a story that gets no controls', async () => {
    vi.mocked(createPropReader).mockResolvedValueOnce(readerOf({ read: () => ({ argTypes: {}, sources: ['/repo/PickProps.ts'] }) }));
    const file = '/repo/pick.stories.ts';
    const plugin = propControls(() => [file], () => 'Pick', { controls: true, api: false }, {}, false);
    (plugin.configResolved as (config: { root: string }) => void)({ root: '/repo' });
    const addWatchFile = vi.fn();
    const transform = plugin.transform as (this: unknown, code: string, id: string) => Promise<{ code: string } | undefined>;
    await expect(transform.call({ warn: vi.fn(), addWatchFile }, 'export default {};\n', file)).resolves.toBeUndefined();
    expect(addWatchFile).toHaveBeenCalledWith('/repo/PickProps.ts');
  });

  it('stops reloading a story file once it is deleted, when TypeDoc writes its JSON', async () => {
    vi.mocked(createPropReader).mockResolvedValueOnce(readerOf());
    const file = '/repo/gone.stories.ts';
    const plugin = propControls(() => [file], () => 'Chip', { controls: false, api: true }, {}, {});
    (plugin.configResolved as (config: { root: string; command: string }) => void)({ root: '/repo', command: 'serve' });
    const watcher = new EventEmitter();
    const getModuleById = vi.fn(() => undefined);
    const server = { watcher, environments: { client: { moduleGraph: { getModuleById } } }, config: { logger: { error: vi.fn() } } };
    (plugin.configureServer as (server: unknown) => void)(server);
    const transform = plugin.transform as (this: unknown, code: string, id: string) => Promise<{ code: string } | undefined>;
    await transform.call({ warn: vi.fn(), addWatchFile: vi.fn() }, 'export default {};\n', file);
    watcher.emit('unlink', file);
    const reload = (vi.mocked(watchFile).mock.calls.at(-1) as unknown[] | undefined)?.[2] as (now: { mtimeMs: number }, before: { mtimeMs: number }) => void;
    reload({ mtimeMs: 2 }, { mtimeMs: 1 });
    expect(getModuleById).not.toHaveBeenCalled();
  });
});
