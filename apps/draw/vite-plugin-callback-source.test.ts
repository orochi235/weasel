// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { callbackSourcePlugin, packageSourceDirs, shouldTransform } from './vite-plugin-callback-source.ts';

const repoRoot = resolve(import.meta.dirname, '../..');

describe('callbackSourcePlugin include dirs', () => {
  it('reach every package that declares tools and actions, not only core', () => {
    const dirs = packageSourceDirs(repoRoot);
    for (const file of [
      'packages/editing/src/actions/move/action.ts',
      'packages/editing/src/tools/rect/useRectTool.ts',
      'packages/routing/src/interactions/actions/action.ts',
      'packages/core/src/tools/builtin/hand/useHandTool.ts',
    ]) expect(shouldTransform(resolve(repoRoot, file), dirs), file).toBe(true);
  });

  it('match a directory, not every path sharing its prefix', () => {
    const dirs = ['/repo/packages/core/src/tools'];
    expect(shouldTransform('/repo/packages/core/src/tools/a.ts', dirs)).toBe(true);
    expect(shouldTransform('/repo/packages/core/src/toolsX/a.ts', dirs)).toBe(false);
  });
});

it('matches slash-normalized Vite IDs against Windows source directories', () => {
  expect(shouldTransform('C:/repo/packages/core/src/actions.ts', [String.raw`C:\repo\packages\core\src`])).toBe(true);
});

it('tags object methods while preserving their keys, receiver, and super calls', async () => {
  const code = `const actions = {
    value: 3,
    run() { return this.value; },
    async *['walk']() { yield this.value; },
    "__proto__"() { return this.value; },
    __proto__: { base() { return 4; } },
    callBase() { return super.base(); },
  };`;
  const plugin = callbackSourcePlugin({ includeDirs: ['/repo'] });
  const transform = plugin.transform as (code: string, id: string) => { code: string } | null;
  const result = transform(code, '/repo/actions.js');
  expect(result).not.toBeNull();
  const actions = new Function(`${result!.code}\nreturn actions;`)();
  expect(actions.run()).toBe(3);
  expect(actions.run.__source).toEqual({ file: '/repo/actions.js', line: 3, col: 4 });
  expect(await actions.walk().next()).toEqual({ value: 3, done: false });
  expect(actions.walk.__source.line).toBe(4);
  expect(actions.__proto__()).toBe(3);
  expect(actions.callBase()).toBe(4);
  expect(actions.callBase.__source).toBeUndefined();
});
