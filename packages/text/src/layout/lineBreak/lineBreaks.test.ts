import { describe, expect, it } from 'vitest';
import { isFullEm } from './lineBreaks';

const at = (c: string) => isFullEm(c.codePointAt(0)!);

describe('isFullEm', () => {
  it('takes wide and fullwidth characters, and no halfwidth or narrow one', () => {
    expect([...'漢あア한、ＡＺ￥😀𠀋'].filter((c) => !at(c))).toEqual([]);
    expect([...'aé—αж₩ｱﾞｶﾡￜ￨￮｡'].filter(at)).toEqual([]);
  });
});
