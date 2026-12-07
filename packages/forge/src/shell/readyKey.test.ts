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
});
