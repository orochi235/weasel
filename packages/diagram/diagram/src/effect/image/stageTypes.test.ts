import { describe, expect, it } from 'vitest';
import { canWire } from '../edit';
import { stageFromType } from '../stageTypes';
import { IMAGE_STAGE_TYPES } from './stageTypes';

const stageOf = (type: string) => stageFromType(IMAGE_STAGE_TYPES.find((t) => t.type === type)!, type);

describe('IMAGE_STAGE_TYPES', () => {
  it('wires a source into the mask port of a Mask stage', () => {
    const p = { stages: [stageOf('source'), stageOf('mask')], wires: [] };
    expect(canWire(p, { stage: 'source', port: 'out' }, { stage: 'mask', port: 'mask' })).toBe(true);
  });
});
