import { describe, expect, it } from 'vitest';
import { parseRoute } from '@weasel-js/gestures';
import { defineTool } from './defineTool';

describe('defineTool — ids a route can name', () => {
  it('refuses an id holding a phase atom\'s delimiter', () => {
    expect(() => parseRoute('[editor:pen:engaged] click')).toThrow();
    expect(() => defineTool({ id: 'editor:pen' })).toThrow(/":"/);
    expect(() => defineTool({ id: 'a,b' })).toThrow(/","/);
    expect(() => defineTool({ id: 'a]' })).toThrow(/"]"/);
  });

  it('refuses an id with edge whitespace', () => {
    expect(() => defineTool({ id: ' pen' })).toThrow(/whitespace/);
  });

  it('takes an id a route reads back as its channel', () => {
    expect(defineTool({ id: 'editor.pen' }).id).toBe('editor.pen');
    expect(parseRoute('[editor.pen:engaged] click').phases).toEqual([{ channel: 'editor.pen', phase: 'engaged' }]);
  });
});
