import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getAtlasFont, registerFont, _resetFontRegistryForTests } from './registerFont';
import { resolveFontVariant } from './resolveFontVariant';
import type { FontFallbackPolicy } from './fallback';
import { setDefaultFontFamily, setFontFallbackPolicy, _resetFallbackForTests } from './fallback';
import {
  registerCanvasFont, unregisterCanvasFont, _resetDynamicFontsForTests,
} from './dynamic/dynamicAtlas';
import { registerTestFont } from './testing/registerTestFont';
import { registerFontOutlines, loadFontOutlines, _resetFontOutlinesForTests } from './outline/registering/outlineRegistry';
import type { OutlineFace } from './outline/parsing/OutlineFace';
import { glyphGeneration, subscribeGlyphReady } from './glyphReady';
import { _resetFallbackForTests as resetFallbackFromSeams } from './test-seams';

/** Register `family` with an atlas whose fetch fails, so it is registered with no face. */
async function registerFailedFont(family: string, weight = 400, style: 'normal' | 'italic' = 'normal'): Promise<void> {
  global.fetch = vi.fn().mockRejectedValue(new Error('down')) as typeof fetch;
  await registerFont(family, { weight, style }, `/fonts/${family}.json`, `/fonts/${family}.png`).catch(() => {});
}

const ALL_POLICIES: readonly FontFallbackPolicy[] = ['substitute', 'canvas', 'none'];

afterEach(() => vi.unstubAllGlobals());

beforeEach(() => {
  _resetFontRegistryForTests();
  _resetFallbackForTests();
  // Canvas enrollment is process-global too: without this a family the
  // 'canvas' policy auto-enrolled stays enrolled for every later test.
  _resetDynamicFontsForTests();
});

describe('substitute policy', () => {
  it('resolves an unregistered family to the default family', async () => {
    await registerTestFont('Inter', 400, 'normal');
    setDefaultFontFamily('Inter');

    const result = resolveFontVariant('Comic Sans', 400, 'normal');

    expect(result.entry).toBe(getAtlasFont('Inter', 400, 'normal'));
    expect(result.substituted).toEqual({ requested: 'Comic Sans', resolved: 'Inter' });
    // The atlas identity a renderer keys its texture lookup on. Reporting the
    // requested family here is what made substitution a visual no-op.
    expect(result.resolved).toEqual({ family: 'Inter', weight: 400, style: 'normal' });
  });

  it('leaves substituted undefined when the requested family resolves', async () => {
    await registerTestFont('Inter', 400, 'normal');

    const result = resolveFontVariant('Inter', 400, 'normal');

    expect(result.entry).not.toBeNull();
    expect(result.substituted).toBeUndefined();
  });

  it('defaults the default family to the first registered family', async () => {
    await registerTestFont('Roboto', 400, 'normal');
    await registerTestFont('Inter', 400, 'normal');

    const result = resolveFontVariant('Nothing', 400, 'normal');

    expect(result.substituted).toEqual({ requested: 'Nothing', resolved: 'Roboto' });
  });

  it('returns a miss when no family is registered at all', () => {
    const result = resolveFontVariant('Nothing', 400, 'normal');

    expect(result.entry).toBeNull();
    expect(result.substituted).toBeUndefined();
  });

  it('does not recurse when the default family is itself unregistered', () => {
    // Silenced only: this now warns (see 'unusable default family' below).
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    setDefaultFontFamily('Ghost');

    const result = resolveFontVariant('AlsoGhost', 400, 'normal');

    expect(result.entry).toBeNull();
    warn.mockRestore();
  });
});

describe('canvas policy', () => {
  it('auto-registers an unknown family with the dynamic rasterizer', () => {
    setFontFallbackPolicy('canvas');

    const result = resolveFontVariant('Helvetica Neue', 400, 'normal');

    expect(result.source).toBe('canvas');
    expect(result.dynamicFace).toBeDefined();
    expect(result.substituted).toBeUndefined();
  });

  it('prefers a baked atlas over canvas enrollment', async () => {
    await registerTestFont('Inter', 400, 'normal');
    setFontFallbackPolicy('canvas');

    const result = resolveFontVariant('Inter', 400, 'normal');

    expect(result.source).toBe('atlas');
    expect(result.entry).not.toBeNull();
  });
});

describe('substitute policy — canvas-registered default family', () => {
  it('substitutes a default family that only the dynamic tier can serve', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    registerCanvasFont('SystemUI');
    setDefaultFontFamily('SystemUI');

    const result = resolveFontVariant('Comic Sans', 400, 'normal');

    // A canvas family never enters the baked registry, so gating substitution
    // on registry membership made this configuration a silent hard miss.
    expect(result.source).toBe('canvas');
    expect(result.dynamicFace).toBeDefined();
    expect(result.substituted).toEqual({ requested: 'Comic Sans', resolved: 'SystemUI' });
    expect(result.resolved).toEqual({ family: 'SystemUI', weight: 400, style: 'normal' });
    warn.mockRestore();
  });

  it('substitutes a default family served by the outline tier', async () => {
    _resetFontOutlinesForTests();
    const face: OutlineFace = { unitsPerEm: 1000, ascender: 0.8, advanceOf: () => 0.5, kernOf: () => 0, glyphD: () => null };
    registerFontOutlines('Brand', {}, new ArrayBuffer(4), { parser: () => face });
    setDefaultFontFamily('Brand');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    expect(resolveFontVariant('Comic Sans', 400, 'normal').entry).toBeNull();
    await loadFontOutlines('Brand');
    const result = resolveFontVariant('Comic Sans', 400, 'normal');

    expect(result.outlineFace).toBe(face);
    expect(result.substituted).toEqual({ requested: 'Comic Sans', resolved: 'Brand' });
    expect(warn.mock.calls.map((c) => c[0] as string).join()).not.toContain('not registered either');
    warn.mockRestore();
    _resetFontOutlinesForTests();
  });

  it('accepts a registered default family that resolves through the dynamic tier', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // Baked at 700/italic only: a 400/normal request walks the whole
    // within-family chain without an anchor and lands on the canvas tier,
    // which returns `entry: null` plus a dynamicFace.
    await registerTestFont('SystemUI', 700, 'italic');
    registerCanvasFont('SystemUI');
    setDefaultFontFamily('SystemUI');

    const result = resolveFontVariant('Comic Sans', 400, 'normal');

    expect(result.entry).toBeNull();
    expect(result.dynamicFace).toBeDefined();
    expect(result.substituted).toEqual({ requested: 'Comic Sans', resolved: 'SystemUI' });
    expect(result.resolved).toEqual({ family: 'SystemUI', weight: 400, style: 'normal' });
    warn.mockRestore();
  });
});

describe('with no canvas to rasterize into', () => {
  it('misses rather than throwing, for the canvas policy and for an enrolled family', () => {
    const noContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    try {
      setFontFallbackPolicy('canvas');
      const policy = resolveFontVariant('Helvetica', 400, 'normal');
      expect([policy.entry, policy.dynamicFace]).toEqual([null, undefined]);
      registerCanvasFont('Georgia');
      const enrolled = resolveFontVariant('Georgia', 400, 'normal');
      expect([enrolled.entry, enrolled.dynamicFace]).toEqual([null, undefined]);
    } finally {
      noContext.mockRestore();
    }
  });
});

describe('canvas enrollment provenance', () => {
  it('serves an explicitly registered canvas family under every policy', async () => {
    await registerTestFont('Inter', 400, 'normal');
    setDefaultFontFamily('Inter');
    registerCanvasFont('Helvetica Neue');

    for (const policy of ALL_POLICIES) {
      setFontFallbackPolicy(policy);
      const result = resolveFontVariant('Helvetica Neue', 400, 'normal');
      // The consumer asked for this family by name; no policy outranks that.
      expect(result.source, `policy ${policy}`).toBe('canvas');
      expect(result.dynamicFace, `policy ${policy}`).toBeDefined();
      expect(result.substituted, `policy ${policy}`).toBeUndefined();
    }
  });

  it('forgets an auto-enrolled family once the policy leaves canvas', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await registerTestFont('Inter', 400, 'normal');
    setDefaultFontFamily('Inter');

    setFontFallbackPolicy('canvas');
    expect(resolveFontVariant('Comic Sans', 400, 'normal').source).toBe('canvas');

    // 'none' is documented as "the previous behavior" — a prior canvas
    // exposure must not keep the family alive through the dynamic tier.
    setFontFallbackPolicy('none');
    const hard = resolveFontVariant('Comic Sans', 400, 'normal');
    expect(hard.entry).toBeNull();
    expect(hard.dynamicFace).toBeUndefined();
    expect(hard.source).toBe('atlas');

    setFontFallbackPolicy('substitute');
    const substituted = resolveFontVariant('Comic Sans', 400, 'normal');
    expect(substituted.entry).toBe(getAtlasFont('Inter', 400, 'normal'));
    expect(substituted.substituted).toEqual({ requested: 'Comic Sans', resolved: 'Inter' });
    warn.mockRestore();
  });

  it('will not substitute to an auto-enrolled family once the policy leaves canvas', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    // Ghost gets auto-enrolled by the 'canvas' policy…
    setFontFallbackPolicy('canvas');
    expect(resolveFontVariant('Ghost', 400, 'normal').source).toBe('canvas');

    // …and is then named as the substitute default under a policy that no
    // longer serves it. Substituting *to* it here renders nothing at all, so
    // the guard must reject it rather than reporting a swap that paints
    // no glyphs.
    setFontFallbackPolicy('substitute');
    setDefaultFontFamily('Ghost');

    const result = resolveFontVariant('Comic Sans', 400, 'normal');

    expect(result.entry).toBeNull();
    expect(result.dynamicFace).toBeUndefined();
    expect(result.substituted).toBeUndefined();
    // And the warning names the real gap: Ghost has no baked atlas either.
    expect(warn.mock.calls[0][0]).toContain('is not registered either');
    warn.mockRestore();
  });

  it('promotes an auto-enrolled family to explicit when a consumer registers it', () => {
    setFontFallbackPolicy('canvas');
    resolveFontVariant('Helvetica Neue', 400, 'normal');

    registerCanvasFont('Helvetica Neue');
    setFontFallbackPolicy('none');

    expect(resolveFontVariant('Helvetica Neue', 400, 'normal').source).toBe('canvas');
  });

  it('leaves no stale provenance behind after unregistering', () => {
    setFontFallbackPolicy('canvas');
    resolveFontVariant('Helvetica Neue', 400, 'normal');
    unregisterCanvasFont('Helvetica Neue');

    registerCanvasFont('Helvetica Neue');
    setFontFallbackPolicy('none');

    expect(resolveFontVariant('Helvetica Neue', 400, 'normal').source).toBe('canvas');
  });
});

describe('warning accuracy', () => {
  it('distinguishes an unregistered family from a registered one with no face loaded', async () => {
    await registerTestFont('Inter', 400, 'normal');
    await registerFailedFont('Slab', 700, 'italic');
    setDefaultFontFamily('Inter');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = resolveFontVariant('Slab', 400, 'normal');

    expect(result.substituted).toEqual({ requested: 'Slab', resolved: 'Inter' });
    const message = warn.mock.calls[0][0] as string;
    expect(message).not.toContain('is not registered');
    expect(message).toContain('none of its atlas faces loaded');
    warn.mockRestore();
  });

  it('still says a never-registered family is not registered', async () => {
    await registerTestFont('Inter', 400, 'normal');
    setDefaultFontFamily('Inter');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    resolveFontVariant('Comic Sans', 400, 'normal');

    expect(warn.mock.calls[0][0]).toContain('is not registered');
    warn.mockRestore();
  });

  it('warns once per variant, not once per resolution', async () => {
    await registerTestFont('Inter', 400, 'normal');
    setDefaultFontFamily('Inter');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    resolveFontVariant('Comic Sans', 400, 'normal');
    resolveFontVariant('Comic Sans', 400, 'normal');
    // Resolution runs per frame — an unguarded warn floods the console.
    expect(warn).toHaveBeenCalledTimes(1);

    // …but a different variant is a distinct thing the app asked for and
    // did not get, so the dedup must be keyed per variant, not per family.
    resolveFontVariant('Comic Sans', 700, 'normal');
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});

describe('unusable default family', () => {
  it('warns when the default family cannot serve the requested variant', async () => {
    // Inter's atlas never loaded, so substituting it resolves to nothing —
    // the invisible-text trap the fallback policy exists to eliminate.
    await registerFailedFont('Inter', 700, 'italic');
    setDefaultFontFamily('Inter');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = resolveFontVariant('Comic Sans', 400, 'normal');

    expect(result.entry).toBeNull();
    expect(result.dynamicFace).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    const message = warn.mock.calls[0][0] as string;
    // Naming only the requested family sends the reader to the wrong fix.
    expect(message).toContain('"Inter"');
    expect(message).toContain('setDefaultFontFamily');
    expect(message).toContain('"Comic Sans"');
    warn.mockRestore();
  });

  it('warns when the default family is not registered at all', () => {
    setDefaultFontFamily('Ghost');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    resolveFontVariant('AlsoGhost', 400, 'normal');

    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0][0]).toContain('"Ghost"');
    warn.mockRestore();
  });

  it('stays silent when no family is registered and no default is set', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    resolveFontVariant('Nothing', 400, 'normal');

    // Nothing to substitute and nothing configured: not a misconfiguration.
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('warns when the explicitly set default family was never registered and is what was asked for', () => {
    // The last silent path: someone named a default that does not exist, and
    // then asked for it. Nothing renders, and the previous guard — which
    // required the family to be registered, because its message asserts as
    // much — skipped it entirely.
    setDefaultFontFamily('Ghost');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = resolveFontVariant('Ghost', 400, 'normal');

    expect(result.entry).toBeNull();
    expect(result.dynamicFace).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    const msg = warn.mock.calls[0][0] as string;
    expect(msg).toContain('"Ghost"');
    expect(msg).toContain('never registered');
    expect(msg).toContain('setDefaultFontFamily');
    warn.mockRestore();
  });

  it('warns once per variant for an unregistered default', () => {
    setDefaultFontFamily('Ghost');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    resolveFontVariant('Ghost', 400, 'normal');
    resolveFontVariant('Ghost', 400, 'normal');
    expect(warn).toHaveBeenCalledTimes(1);

    resolveFontVariant('Ghost', 700, 'normal');
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('warns once per variant', async () => {
    await registerTestFont('Inter', 700, 'italic');
    setDefaultFontFamily('Inter');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    resolveFontVariant('Comic Sans', 400, 'normal');
    resolveFontVariant('Comic Sans', 400, 'normal');
    expect(warn).toHaveBeenCalledTimes(1);

    resolveFontVariant('Comic Sans', 700, 'normal');
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('warns when the requested family is itself the unusable default', async () => {
    await registerFailedFont('Inter', 700, 'italic');
    setDefaultFontFamily('Inter');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    const result = resolveFontVariant('Inter', 400, 'normal');

    expect(result.entry).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    const msg = warn.mock.calls[0][0] as string;
    expect(msg).toContain('Inter');
    expect(msg).toContain('400/normal');
    warn.mockRestore();
  });
});

describe('reset seams', () => {
  it('clears the warn-once cache when only the fallback state is reset', async () => {
    await registerTestFont('Inter', 400, 'normal');
    setDefaultFontFamily('Inter');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

    resolveFontVariant('Comic Sans', 400, 'normal');
    expect(warn).toHaveBeenCalledTimes(1);

    // The registry keeps its fonts; only the fallback state goes back to
    // defaults. A test resetting just this used to swallow its next warning.
    _resetFallbackForTests();
    setDefaultFontFamily('Inter');
    resolveFontVariant('Comic Sans', 400, 'normal');

    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('is reachable from the test-seam entry like every other reset seam', () => {
    // Policy is global module state that changes rendering: a downstream
    // package's test that sets one has to be able to unset it. It reaches
    // them through `@weasel-js/font/test-seams` rather than the package
    // barrel, so an application importing the barrel never sees them.
    expect(resetFallbackFromSeams).toBe(_resetFallbackForTests);
  });
});

describe("'none' policy", () => {
  it('leaves an unregistered family a hard miss even with a default family set', async () => {
    await registerTestFont('Inter', 400, 'normal');
    setDefaultFontFamily('Inter');
    setFontFallbackPolicy('none');

    const result = resolveFontVariant('Comic Sans', 400, 'normal');

    expect(result.entry).toBeNull();
    expect(result.substituted).toBeUndefined();
  });
});

// A change to what a family resolves to changes every layout drawn from it, so
// it has to reach the caches that poll `glyphGeneration` and the canvases that
// subscribe — or text keeps painting under the policy it was laid out with.
describe('changing what a family resolves to', () => {
  const advances = (change: () => void): boolean => {
    const before = glyphGeneration();
    change();
    return glyphGeneration() !== before;
  };

  it('advances the glyph generation when the policy changes, and only then', () => {
    expect(advances(() => setFontFallbackPolicy('canvas'))).toBe(true);
    expect(advances(() => setFontFallbackPolicy('canvas'))).toBe(false);
    expect(advances(() => setFontFallbackPolicy('none'))).toBe(true);
  });

  it('advances it when the default family changes, and only then', () => {
    expect(advances(() => setDefaultFontFamily('Inter'))).toBe(true);
    expect(advances(() => setDefaultFontFamily('Inter'))).toBe(false);
  });

  it('advances it when a canvas family is enrolled or dropped, and only then', () => {
    expect(advances(() => registerCanvasFont('Georgia'))).toBe(true);
    expect(advances(() => registerCanvasFont('Georgia'))).toBe(false);
    expect(advances(() => unregisterCanvasFont('Georgia'))).toBe(true);
    expect(advances(() => unregisterCanvasFont('Georgia'))).toBe(false);
  });

  it('tells subscribed canvases to repaint', () => {
    const cb = vi.fn();
    const unsubscribe = subscribeGlyphReady(cb);
    try {
      setFontFallbackPolicy('none');
      expect(cb).toHaveBeenCalledTimes(1);
    } finally {
      unsubscribe();
    }
  });
});
