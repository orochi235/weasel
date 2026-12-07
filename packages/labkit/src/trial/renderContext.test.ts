import { describe, expect, it } from 'vitest';
import { createRenderContext, type RenderContextSources } from './renderContext';

const sources = (job: RenderContextSources['job']): RenderContextSources =>
  ({
    record: { id: 't', instrumentName: 'X', config: {}, state: {}, view: null },
    config: {},
    over: undefined,
    clock: undefined,
    job,
  }) as unknown as RenderContextSources;

describe('createRenderContext', () => {
  it('has no job property for an instrument without a job', () => {
    expect(Object.hasOwn(createRenderContext(sources(undefined)), 'job')).toBe(false);
  });
});
