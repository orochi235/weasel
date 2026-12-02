import { describe, expect, it } from 'vitest';
import { markLayers } from './mark';

describe('markLayers', () => {
  it('gives a part drawn without a stroke exactly one stroke-width in the cut, the band', () => {
    const { cut } = markLayers('<path stroke-width="1" stroke="none" d="M0 0h4"/>');
    expect(cut.body.match(/stroke-width=/g)).toHaveLength(1);
    expect(cut.body).toBe('<path stroke-width="6" d="M0 0h4"/>');
  });
});
