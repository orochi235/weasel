import type { PrefGroup } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { AUTO } from './auto';
import { f } from './builder';
import { fillConfigDefaults } from './path';
import { resolveConfigSchema } from './resolve';

describe('fillConfigDefaults by schema', () => {
  const resolved = resolveConfigSchema(
    f.schema({
      weights: f.custom('weights', { a: 1, b: 2 }),
      view: f.group({ grid: f.boolean(true), zoom: f.number(1) }),
    }),
  );

  it('keeps a stored map whole, so a removed default entry stays removed', () => {
    const filled = fillConfigDefaults(
      { weights: { a: 5 }, view: { grid: false } },
      { weights: { a: 1, b: 2 }, view: { grid: true, zoom: 1 } },
      resolved.group,
    );
    expect(filled).toEqual({ weights: { a: 5 }, view: { grid: false, zoom: 1 } });
  });

  it('keeps AUTO stored where an object leaf defaults to a record', () => {
    const group = {
      name: '',
      children: {
        box: { kind: 'object', name: 'Box', description: '', default: { w: 1 }, children: {} },
      },
    } as unknown as PrefGroup;
    expect(fillConfigDefaults({ box: AUTO }, { box: { w: 1 } }, group)).toEqual({ box: AUTO });
    expect(fillConfigDefaults({ box: AUTO }, { box: { w: 1 } })).toEqual({ box: AUTO });
  });

  it('closes a cycle in the defaults rather than following it', () => {
    const loop: Record<string, unknown> = { n: 1 };
    loop.self = loop;
    const filled = fillConfigDefaults({ other: 2 }, { other: 0, loop }) as unknown as {
      loop: { self: unknown };
    };
    expect(filled.loop.self).toBe(filled.loop);
  });
});
