import { describe, expect, it } from 'vitest';
import { createLanes } from './lanes';

describe('a sweep with no frame to follow', () => {
  it('retires a group lane its last subject left', () => {
    const group = {};
    const lanes = createLanes(() => ({ group, tag: 0 }));
    const slot = lanes.join(1, {}, [0]);
    lanes.frame(0);
    expect(lanes.columns(group)).not.toBeNull();
    lanes.leave(slot);
    lanes.sweep();
    expect(lanes.columns(group)).toBeNull();
  });
});
