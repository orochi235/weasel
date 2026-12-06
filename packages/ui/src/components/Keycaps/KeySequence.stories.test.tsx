import { describe, expect, it } from 'vitest';
import meta from './KeySequence.stories';
import { relabel } from './keycapLegends.story';

describe('KeySequence stories', () => {
  it('describes the platform control by the legend it renders', () => {
    expect(meta.argTypes?.platform?.description).toContain(`⌘ → ${relabel('⌘', 'windows', 'auto')} on Windows`);
  });
});
