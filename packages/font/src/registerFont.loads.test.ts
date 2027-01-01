/**
 * How registrations of one variant share, replace and outlive each other's loads: which fetch lands, which failure
 * counts, and what a caller waiting on one hears.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  registerFont, getAtlasFont, familyFailure, isFontPending, variantKeysOf, _resetFontRegistryForTests,
} from './registerFont';
import { warmFonts } from './warmFonts';
import { faceGeneration, subscribeGlyphReady } from './glyphReady';
import { FIXTURE_FONT } from './FontAtlas';

/** Fetches of one URL waiting on a gate, in call order; a URL with none waiting answers at once. */
const gates = new Map<string, Promise<void>[]>();

/** Hold the next fetch of `url` until `release`, or fail it with `fail`. */
function hold(url: string): { release: () => void; fail: () => void } {
  let release!: () => void;
  let fail!: () => void;
  const gate = new Promise<void>((resolve, reject) => {
    release = resolve;
    fail = () => reject(new Error(`404 at ${url}`));
  });
  gate.catch(() => {});
  gates.set(url, [...(gates.get(url) ?? []), gate]);
  return { release, fail };
}

const fetched = (): string[] => (global.fetch as ReturnType<typeof vi.fn>).mock.calls.map((c) => c[0] as string);
const settledYet = async (p: Promise<unknown>): Promise<boolean> => {
  let settled = false;
  p.then(() => { settled = true; }, () => { settled = true; });
  await new Promise((r) => setTimeout(r, 0));
  return settled;
};

beforeEach(() => {
  _resetFontRegistryForTests();
  gates.clear();
  const encoder = new TextEncoder();
  global.fetch = vi.fn((url: string) => {
    const gate = gates.get(url)?.shift() ?? Promise.resolve();
    return gate.then(() => (url.endsWith('.json')
      ? { ok: true, json: () => Promise.resolve(FIXTURE_FONT) }
      : { ok: true, blob: () => Promise.resolve(new Blob([encoder.encode('PNG')], { type: 'image/png' })) }));
  }) as unknown as typeof fetch;
  global.createImageBitmap = vi.fn(() => Promise.resolve({ width: 512, height: 512, close: vi.fn() } as unknown as ImageBitmap)) as unknown as typeof createImageBitmap;
});

describe('registerFont replacing a variant', () => {
  it('lands the newest fetch of URLs it went back to, whatever an older fetch of them does', async () => {
    const first = hold('/a.json');
    const slow = registerFont('f', {}, '/a.json', '/a.png').catch(() => {});
    await registerFont('f', {}, '/b.json', '/b.png', { replace: true });
    const b = getAtlasFont('f');
    const again = hold('/a.json');
    const back = registerFont('f', {}, '/a.json', '/a.png', { replace: true });
    first.fail();
    await slow;
    again.release();
    await back;
    expect(getAtlasFont('f')).not.toBe(b);
    await expect(registerFont('f', {}, '/c.json', '/c.png')).rejects.toThrow(/\/a\.json and \/a\.png, not \/c\.json/);
  });

  it('keeps an older fetch of the same URLs from landing over the newer one', async () => {
    const first = hold('/a.json');
    const slow = registerFont('f', {}, '/a.json', '/a.png');
    await registerFont('f', {}, '/b.json', '/b.png', { replace: true });
    await registerFont('f', {}, '/a.json', '/a.png', { replace: true });
    const newest = getAtlasFont('f');
    first.release();
    await slow;
    expect(getAtlasFont('f')).toBe(newest);
  });

  it('joins a replacement still fetching when called again with its URLs', async () => {
    await registerFont('f', {}, '/a.json', '/a.png');
    const gate = hold('/b.json');
    const replacing = registerFont('f', {}, '/b.json', '/b.png', { replace: true });
    const again = registerFont('f', {}, '/b.json', '/b.png');
    expect(await settledYet(again)).toBe(false);
    gate.release();
    await Promise.all([replacing, again]);
  });

  it('keeps the same registration promise when a lazy fetch starts', async () => {
    const declared = registerFont('f', {}, '/a.json', '/a.png', { lazy: true });
    expect(registerFont('f', {}, '/a.json', '/a.png')).toBe(declared);
    expect(registerFont('f', {}, '/a.json', '/a.png', { lazy: true })).toBe(declared);
    await declared;
  });

  it('fetches an eager replacement of a lazy declaration now, settling the declaration with it', async () => {
    const declared = registerFont('f', {}, '/a.json', '/a.png', { lazy: true });
    await registerFont('f', {}, '/b.json', '/b.png', { replace: true });
    await declared;
    expect(fetched()).toEqual(['/b.json', '/b.png']);
    expect(getAtlasFont('f')).not.toBeNull();
  });

  it('fetches a lazy replacement of a landed variant now, since text already draws in it', async () => {
    await registerFont('f', {}, '/a.json', '/a.png');
    await registerFont('f', {}, '/b.json', '/b.png', { lazy: true, replace: true });
    expect(fetched()).toContain('/b.json');
  });

  it('does not count a failed replacement against a variant still drawing its landed face', async () => {
    await registerFont('f', {}, '/a.json', '/a.png');
    hold('/b.json').fail();
    await expect(registerFont('f', {}, '/b.json', '/b.png', { replace: true })).rejects.toThrow(/404/);
    expect(familyFailure('f')).toBeUndefined();
    await expect(warmFonts(['f'])).resolves.toBeUndefined();
  });

  it('keeps warmFonts waiting through a superseded fetch for the one that replaced it', async () => {
    const first = hold('/a.json');
    registerFont('f', {}, '/a.json', '/a.png');
    const warm = warmFonts(['f']);
    const second = hold('/b.json');
    const replacing = registerFont('f', {}, '/b.json', '/b.png', { replace: true });
    first.release();
    expect(await settledYet(warm)).toBe(false);
    second.release();
    await replacing;
    await warm;
    expect(getAtlasFont('f')).not.toBeNull();
  });
});

describe('registerFont starting a load', () => {
  it('moves the face generation as an eager load starts, as a lazy declaration does', () => {
    hold('/a.json');
    const before = faceGeneration();
    void registerFont('f', {}, '/a.json', '/a.png').catch(() => {});
    expect(faceGeneration()).not.toBe(before);
  });
});

describe('warmFonts with a replacement fetching', () => {
  it('counts a landed variant loaded, whether it is the one asked for or the one the chain picks', async () => {
    await registerFont('f', {}, '/a.json', '/a.png');
    hold('/b.json');
    void registerFont('f', {}, '/b.json', '/b.png', { replace: true });
    expect(await settledYet(warmFonts([{ family: 'f', weight: 400 }]))).toBe(true);
    expect(await settledYet(warmFonts([{ family: 'f', weight: 450 }]))).toBe(true);
    expect(await settledYet(warmFonts(['f']))).toBe(true);
  });
});

describe('registerFont failures', () => {
  it('stops counting a family pending once its replacement fails, whatever the fetch it superseded does', async () => {
    hold('/a.json');
    void registerFont('f', {}, '/a.json', '/a.png').catch(() => {});
    hold('/b.json').fail();
    await registerFont('f', {}, '/b.json', '/b.png', { replace: true }).catch(() => {});
    expect(isFontPending('f')).toBe(false);
  });

  it('fetches the URLs of a retry it accepts, however soon after the failure', async () => {
    const first = hold('/a.json');
    void registerFont('f', {}, '/a.json', '/a.png').catch(() => {});
    first.fail();
    let retried = false;
    for (let turn = 0; turn < 50 && !retried; turn++) {
      // Refused while the failing load still holds the variant; the first accepted one has to load.
      retried = await registerFont('f', {}, '/b.json', '/b.png').then(() => true, (err: Error) => {
        if (!/already registered/.test(err.message)) throw err;
        return false;
      });
    }
    expect(retried).toBe(true);
    expect(fetched()).toContain('/b.json');
  });

  it('rejects a URL conflict rather than throwing, so a caller\'s catch hears it', async () => {
    await registerFont('f', {}, '/a.json', '/a.png');
    const report = vi.fn();
    expect(() => registerFont('f', {}, '/b.json', '/b.png', { lazy: true }).catch(report)).not.toThrow();
    await Promise.resolve();
    expect(report).toHaveBeenCalledWith(expect.objectContaining({ message: expect.stringMatching(/replace: true/) }));
  });

  it('leaves no unhandled rejection when a lazy registration nobody awaited fails to load', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      hold('/a.json').fail();
      void registerFont('f', {}, '/a.json', '/a.png', { lazy: true });
      await warmFonts(['f']).catch(() => {});
      await new Promise((r) => setTimeout(r, 0));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });

  it('leaves no unhandled rejection from a load it started before rejecting for a family never registered', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    try {
      hold('/a.json').fail();
      registerFont('f', {}, '/a.json', '/a.png', { lazy: true }).catch(() => {});
      await expect(warmFonts([{ family: 'f' }, 'never'])).rejects.toThrow(/never registered/);
      await new Promise((r) => setTimeout(r, 0));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });

  it('records a failed load before telling glyph-ready subscribers, so they see it failed, not loading', async () => {
    const seen: { keys: string[]; failure: unknown }[] = [];
    const off = subscribeGlyphReady(() => seen.push({ keys: [...variantKeysOf('f')], failure: familyFailure('f') }));
    hold('/a.json').fail();
    await registerFont('f', {}, '/a.json', '/a.png').catch(() => {});
    off();
    expect(seen.at(-1)).toEqual({ keys: [], failure: expect.any(Error) });
  });
});
