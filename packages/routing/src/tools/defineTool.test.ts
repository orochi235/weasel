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

  it('takes exactly the ids a route\'s phase slot can name as a channel', () => {
    for (const id of ['rect', 'editor:pen', '[rect', 'a,b', 'initial', '&self', '!x', 'pen tool', 'a-b_c.d']) {
      const registers = (() => { try { defineTool({ id }); return true; } catch { return false; } })();
      const parses = (() => { try { parseRoute(`[${id}:initial] click`); return true; } catch { return false; } })();
      expect(parses, id).toBe(registers);
    }
  });
});
