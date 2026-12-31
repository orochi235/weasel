/** Which colors a canvas hands its chrome, and that it paints again when they change. */
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { render, act, cleanup } from '@testing-library/react';
import { Canvas } from '@weasel-js/core/testing/BareCanvas';
import { createGLRecorder } from '@weasel-js/renderer/testing/glRecorder';
import type { RenderLayer } from '../../core/layers/render';
import { CHROME_COLORS, chromeColorFrom, type ChromeColors } from '../../core/selection/chromeColors';

// Without a context that answers like WebGL2 every paint bails out early, and these pass on nothing.
beforeAll(() => {
  const recorder = createGLRecorder();
  (HTMLCanvasElement.prototype as unknown as { getContext: unknown }).getContext =
    vi.fn((kind: unknown) => (kind === 'webgl2' ? recorder.gl : null));
});
afterEach(() => { cleanup(); });

const { token, fallback } = CHROME_COLORS.selection;
const frame = () => act(async () => { await new Promise<void>((r) => requestAnimationFrame(() => r())); });

/** Mounts a canvas with one layer that notes the selection color at each draw. */
async function mount(chromeColors?: ChromeColors, style?: Record<string, string>) {
  const seen: string[] = [];
  const layer: RenderLayer<unknown> = {
    id: 'probe', label: 'Probe', space: 'screen',
    draw: (data) => { seen.push(chromeColorFrom(data, CHROME_COLORS.selection)); return []; },
  };
  const layers = { grid: null, probe: { layer } };
  const at = (colors?: ChromeColors) => (
    <div style={style}><Canvas width={50} height={50} layers={layers} chromeColors={colors} /></div>
  );
  const view = render(at(chromeColors));
  await frame();
  return { seen, host: view.container.firstElementChild as HTMLElement, give: async (c?: ChromeColors) => { view.rerender(at(c)); await frame(); } };
}

describe('the colors a canvas paints its chrome in', () => {
  it('are the host’s record, then the theme over the canvas, then the role’s own', async () => {
    expect((await mount()).seen.at(-1)).toBe(fallback);
    expect((await mount(undefined, { [token]: '#123456' })).seen.at(-1)).toBe('#123456');
    expect((await mount({ [token]: '#abcdef' }, { [token]: '#123456' })).seen.at(-1)).toBe('#abcdef');
    expect((await mount({ '--wzl-other': '#abcdef' }, { [token]: '#123456' })).seen.at(-1)).toBe('#123456');
  });

  it('are the role’s own where the theme names one a paint cannot hold', async () => {
    expect((await mount({ [token]: 'color-mix(in oklab, red, blue)' })).seen.at(-1)).toBe(fallback);
  });

  it('are read again, and painted, when the theme above the canvas changes', async () => {
    const { seen, host } = await mount(undefined, { [token]: '#123456' });
    const before = seen.length;
    host.style.setProperty(token, '#654321');
    await frame();
    expect(seen.length).toBeGreaterThan(before);
    expect(seen.at(-1)).toBe('#654321');
  });

  it('follow a record the host replaces', async () => {
    const { seen, give } = await mount({ [token]: '#111111' });
    await give({ [token]: '#222222' });
    expect(seen.at(-1)).toBe('#222222');
    await give(undefined);
    expect(seen.at(-1)).toBe(fallback);
  });
});

describe('chromeColorFrom', () => {
  it('answers the fallback for plain data, and asks a state or a draw envelope', () => {
    const chromeColor = () => '#010203';
    for (const plain of [null, undefined, {}, 'x']) expect(chromeColorFrom(plain, CHROME_COLORS.guide)).toBe(CHROME_COLORS.guide.fallback);
    expect(chromeColorFrom({ chromeColor }, CHROME_COLORS.guide)).toBe('#010203');
    expect(chromeColorFrom({ getChromeState: () => ({ chromeColor }) }, CHROME_COLORS.guide)).toBe('#010203');
  });
});
