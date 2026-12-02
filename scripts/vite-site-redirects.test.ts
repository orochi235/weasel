import { describe, expect, it } from 'vitest';
import ports from './dev-ports.json' with { type: 'json' };
import { forgeRedirect } from './vite-site-redirects';

describe('forgeRedirect', () => {
  it('goes to forge on the host asked, with or without the slash, keeping the query', () => {
    expect(forgeRedirect('/weasel/forge', 'localhost:33451')).toBe(`http://localhost:${ports.forge}/`);
    expect(forgeRedirect('/weasel/forge/?a=1', '192.168.1.5:33451')).toBe(`http://192.168.1.5:${ports.forge}/?a=1`);
    expect(forgeRedirect('/weasel/forge', '[::1]:33451')).toBe(`http://[::1]:${ports.forge}/`);
  });

  it('leaves every other path alone', () => {
    expect(forgeRedirect('/weasel/', 'localhost')).toBeUndefined();
    expect(forgeRedirect('/weasel/forgery', 'localhost')).toBeUndefined();
  });
});
