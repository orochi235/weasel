import { beforeEach, describe, expect, it } from 'vitest';
import {
  _clearHeldFontUrls, _heldFontUrlFamilyCount, atlasUrlsOf, claimFontUrls, landFontUrls, releaseFontUrls,
} from './heldFontUrls';

beforeEach(() => _clearHeldFontUrls());

describe('held font URLs', () => {
  it('reads back a URL holding a newline whole, and compares it whole', () => {
    claimFontUrls('F', '400|normal', 'f.json\n', 'f.png');
    expect(atlasUrlsOf('F')).toEqual({ metricsUrl: 'f.json\n', atlasUrl: 'f.png' });
    expect(claimFontUrls('F', '400|normal', 'f.json\n', 'f.png')).toBe(false);
    expect(() => claimFontUrls('F', '400|normal', 'f.json', '\nf.png')).toThrow(/already registered/);
  });

  it('lets go of the family when its last variant\'s first registration fails', () => {
    claimFontUrls('F', '400|normal', 'a.json', 'a.png');
    claimFontUrls('F', '700|normal', 'b.json', 'b.png');
    releaseFontUrls('F', '400|normal', 'a.json', 'a.png');
    expect(_heldFontUrlFamilyCount()).toBe(1);
    releaseFontUrls('F', '700|normal', 'b.json', 'b.png');
    expect(_heldFontUrlFamilyCount()).toBe(0);
    expect(atlasUrlsOf('F')).toBeUndefined();
  });

  it('falls back to the landed atlas\'s URLs when a replacement fails', () => {
    claimFontUrls('F', '400|normal', 'a.json', 'a.png');
    expect(landFontUrls('F', '400|normal', 'a.json', 'a.png')).toBe(true);
    expect(claimFontUrls('F', '400|normal', 'b.json', 'b.png', true)).toBe(true);
    releaseFontUrls('F', '400|normal', 'b.json', 'b.png');
    expect(atlasUrlsOf('F')).toEqual({ metricsUrl: 'a.json', atlasUrl: 'a.png' });
  });
});
