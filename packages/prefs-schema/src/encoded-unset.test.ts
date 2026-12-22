import { expect, it } from 'vitest';
import type { PrefGroup } from './groups';
import { prefJudge, prefReader } from './judge';

const encoding = { read: (value: unknown) => value === 'on' || value === true, write: (value: boolean) => value ? 'on' : 'off' };

it('encoded unset', () => {
  const flag = { kind: 'boolean', name: '', description: '', default: true, scopes: [{ selector: 'mode' }], encoding };
  const root: PrefGroup = { name: '', children: {
    auto: { ...flag, auto: { on: true, value: 'on' } },
    emptyAuto: { ...flag, auto: { on: true } },
    scoped: { ...flag, defaultScope: { $by: 'mode', $in: { one: 'on' } } },
    emptyScope: { ...flag, defaultScope: { $by: 'mode', $in: { two: 'on' } } },
  } };
  const judge = prefJudge(root, prefReader(root, { mode: 'one' }));
  for (const path of ['auto', 'scoped']) expect(judge({ path, is: true }, 'showIf')).toBe(true);
  for (const path of ['emptyAuto', 'emptyScope']) expect(judge({ path, is: false }, 'showIf')).toBe(true);
});
