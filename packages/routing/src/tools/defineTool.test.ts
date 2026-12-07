import { describe, expect, it } from 'vitest';
import { parseRoute } from '@weasel-js/gestures';
import { defineTool } from './defineTool';
import { routesForSpec } from './routing/reflection/registry';

describe('defineTool — ids a route can name', () => {
  it('refuses an id holding a phase list\'s delimiter', () => {
    expect(() => defineTool({ id: 'a,b' })).toThrow(/","/);
    expect(() => defineTool({ id: 'a]' })).toThrow(/"]"/);
    expect(() => defineTool({ id: '[a' })).toThrow(/"\["/);
  });

  it('refuses an id with edge whitespace', () => {
    expect(() => defineTool({ id: ' pen' })).toThrow(/whitespace/);
  });

  it('takes an id holding ":", whose phase routes read back', () => {
    expect(defineTool({ id: 'editor:pen' }).id).toBe('editor:pen');
    const [route] = routesForSpec({ kind: 'click', phase: [{ channel: 'editor:pen', phase: 'engaged' }] });
    expect(parseRoute(route!).phases).toEqual([{ channel: 'editor:pen', phase: 'engaged' }]);
  });
});
