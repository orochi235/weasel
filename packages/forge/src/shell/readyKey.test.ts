import { configKey } from '../protocol/messages';

import { f } from '@weasel-js/labkit/config';
import { describe, expect, it } from 'vitest';
import { describeSchema } from '../protocol/schema';
import { type FrameReady, readyKey } from './readyKey';

const readyOf = (schema: unknown): FrameReady =>
  ({ type: 'ready', schema, layout: 'centered', viewport: null }) as unknown as FrameReady;

describe('readyKey', () => {
  it('tells a schema apart from the same fields declared in another order', () => {
    const ab = describeSchema(f.schema({ a: f.string('x'), b: f.number(1) }));
    const ba = describeSchema(f.schema({ b: f.number(1), a: f.string('x') }));
    expect(readyKey(readyOf(ab))).not.toBe(readyKey(readyOf(ba)));
    expect(readyKey(readyOf(ab))).toBe(readyKey(readyOf(describeSchema(f.schema({ a: f.string('x'), b: f.number(1) })))));
  });

  it('counts the contents of a default JSON writes as an empty object', () => {
    const field = (initial: unknown) => readyKey(readyOf({ nodes: { pick: { kind: 'custom', initial } } }));
    expect(field(new Map([['width', 10]]))).not.toBe(field(new Map([['width', 20]])));
    expect(field(/a/)).not.toBe(field(/b/));
    expect(field(new Uint8Array([1]).buffer)).not.toBe(field(new Uint8Array([2]).buffer));
    expect(field(10n)).not.toBe(field(20n));
  });

  it('tells a default sharing one object between two fields from one holding two equal copies', () => {
    const field = (initial: unknown) => readyKey(readyOf({ nodes: { pick: { kind: 'custom', initial } } }));
    const shared = { w: 1 };
    const when = new Date(0);
    expect(field({ a: shared, b: shared })).not.toBe(field({ a: { w: 1 }, b: { w: 1 } }));
    expect(field({ a: when, b: when })).not.toBe(field({ a: new Date(0), b: new Date(0) }));
    const tags = new Map([['t', 1]]);
    expect(field([tags, tags])).not.toBe(field([new Map([['t', 1]]), new Map([['t', 1]])]));
    expect(field({ a: { w: 1 }, b: { w: 1 } })).toBe(field({ a: { w: 1 }, b: { w: 1 } }));
  });

  it('tells two cyclic defaults apart by what their back edge points at', () => {
    const field = (initial: unknown) => readyKey(readyOf({ nodes: { item: { kind: 'custom', initial } } }));
    const toItem = (): unknown => {
      const item: { links: unknown[] } = { links: [] };
      item.links.push({ to: 'a' }, item);
      return item;
    };
    const toLinks = (): unknown => {
      const item: { links: unknown[] } = { links: [] };
      item.links.push({ to: 'a' }, item.links);
      return item;
    };
    expect(field(toItem())).not.toBe(field(toLinks()));
    expect(field(toItem())).toBe(field(toItem()));
  });
});

const resizableBuffer = (maxByteLength: number): ArrayBuffer => Reflect.construct(ArrayBuffer, [1, { maxByteLength }]);

describe.each([
  ['configKey', configKey],
  ['readyKey', (value: unknown) => readyKey(readyOf({ default: value }))],
] as const)('%s port fidelity', (_name, key) => {
  it.each([
    ['resizable buffer capacity', resizableBuffer(8), resizableBuffer(16)],
    ['fixed and resizable buffers', new ArrayBuffer(1), resizableBuffer(1)],
    ['backing buffer data', Uint8Array.of(1, 2).subarray(1), Uint8Array.of(3, 2).subarray(1)],
    ['view placement', Uint8Array.of(2, 2).subarray(0, 1), Uint8Array.of(2, 2).subarray(1)],
    ['explicit undefined fields', {}, { label: undefined }],
    ['array holes', Array(1), [undefined]],
    ['named array fields', [1], Object.assign([1], { label: undefined })],
    ['negative zero', 0, -0],
  ])('distinguishes %s', (_difference, a, b) => {
    expect(key(a)).not.toBe(key(b));
  });
});
