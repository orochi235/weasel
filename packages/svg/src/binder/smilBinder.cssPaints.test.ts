import { describe, expect, it } from 'vitest';
import { play } from './played.fixture';

describe('svgClipBinder on CSS animations of a color changing its alpha', () => {
  const fillAt = (frames: string, animation: string) => {
    const { dataAt } = play(`<style>@keyframes k { ${frames} } #r { animation: k ${animation} }</style><rect id="r" width="5" height="5"/>`);
    return (ms: number) => dataAt('r', ms).fill?.paint?.color;
  };

  it('mixes them premultiplied, as Chromium does, in a pass cut short and past an overshoot too', () => {
    const fade = 'from { fill: transparent } to { fill: red }';
    expect([250, 500, 1000].map(fillAt(fade, '1s linear both'))).toEqual(['#ff000040', '#ff000080', '#ff0000']);
    expect([250, 500, 900].map(fillAt(fade, '1s linear 0.5 both'))).toEqual(['#ff000040', '#ff000080', '#ff000080']);
    const mixed = fillAt('from { fill: rgb(0 0 255 / .2) } to { fill: red }', '1s cubic-bezier(.3,-1,.7,2) both');
    expect([500, 850].map(mixed)).toEqual(['#d4002b99', '#ff0000']);
  });
});

describe('svgClipBinder on CSS animations of a paint that is no color', () => {
  const FRAMES = '@keyframes s { from { stroke: #ff0000 } to { stroke: #0000ff } } @keyframes f { from { fill: #ff0000 } to { fill: #0000ff } } ';
  const strokeAt = (animation: string) => {
    const { dataAt } = play(`<style>${FRAMES}#r { animation: ${animation} }</style><rect id="r" width="5" height="5" stroke="none"/><rect id="s" width="5" height="5" style="animation: f 9s"/>`);
    return (ms: number) => dataAt('r', ms).stroke?.paint?.color;
  };

  it('leaves a stroke of none undrawn wherever the animation does not show', () => {
    const once = strokeAt('s 1s step-end');
    expect([0, 999, 1000, 2000, 500].map(once)).toEqual(['#ff0000', '#ff0000', undefined, undefined, '#ff0000']);
    const late = strokeAt('s 1s step-end 1s');
    expect([0, 500, 1000, 1500, 2500, 500].map(late)).toEqual([undefined, undefined, '#ff0000', '#ff0000', undefined, undefined]);
    const often = strokeAt('s 1s step-end 1s 5');
    expect([500, 1500, 3500, 5500, 6000, 7000].map(often)).toEqual([undefined, '#ff0000', '#ff0000', '#ff0000', undefined, undefined]);
    const held = strokeAt('s 1s step-end 1s forwards');
    expect([0, 500, 1500, 2000, 5000].map(held)).toEqual([undefined, undefined, '#ff0000', '#0000ff', '#0000ff']);
  });

  it('gives a gradient fill back once the animation ends', () => {
    const { dataAt } = play(`<style>${FRAMES}#r { animation: f 1s linear }</style><linearGradient id="l"><stop stop-color="red"/><stop offset="1" stop-color="lime"/></linearGradient>`
      + '<rect id="r" width="5" height="5" fill="url(#l)"/>');
    expect(dataAt('r', 0).fill?.paint?.color).toBe('#ff0000');
    expect(dataAt('r', 1500).fill?.paint).toMatchObject({ kind: 'linear-gradient' });
  });

  const GRADIENT = '<linearGradient id="l"><stop stop-color="red"/><stop offset="1" stop-color="lime"/></linearGradient>';
  /** What `#r`'s fill, `own` unanimated, is at each time: a color, or the kind of any other paint. */
  const fills = (own: string, frames: string, animation: string, times: number[]) => {
    const { dataAt } = play(`<style>@keyframes k { ${frames} } #r { animation: k ${animation} }</style>${GRADIENT}<rect id="r" width="5" height="5" fill="${own}"/>`);
    return times.map((t) => { const paint = dataAt('r', t).fill?.paint as { color?: string; kind?: string } | undefined; return paint?.color ?? paint?.kind; });
  };

  it('switches between a color and the element\'s own paint halfway where a keyframe leaves it, as Chromium does', () => {
    const red = '#ff0000';
    for (const [own, shown] of [['none', undefined], ['url(#l)', 'linear-gradient']] as const) {
      const at = (frames: string, animation: string, times: number[]) => fills(own, frames, animation, times);
      for (const to of ['to { fill: red }', `from { fill: ${own} } to { fill: red }`, 'from { fill: revert-layer } to { fill: red }']) {
        expect(at(to, '1s linear both', [0, 499, 500, 1000, 1500, 250]), to).toEqual([shown, shown, red, red, red, shown]);
      }
      expect(at('to { fill: red }', '1s linear reverse both', [0, 500, 501, 1500])).toEqual([red, red, shown, shown]);
      expect(at('to { fill: red }', '1s linear 2 alternate both', [0, 501, 1499, 1501, 2500, 750])).toEqual([shown, red, red, shown, shown, red]);
      expect(at('from { fill: red }', '1s linear', [0, 499, 500, 1500, 250])).toEqual([red, red, shown, shown, red]);
      expect(at('50% { fill: red }', '1s linear', [0, 249, 250, 749, 751, 1500])).toEqual([shown, shown, red, red, shown, shown]);
      expect(at('50% { fill: red }', '1s linear 5', [249, 3500, 4249, 4500, 5500])).toEqual([shown, red, shown, red, shown]);
      expect(at('to { fill: rgb(255 0 0 / .5) }', '1s linear 0.75 both', [250, 700, 2000])).toEqual([shown, '#ff000080', '#ff000080']);
    }
  });

  it('shows the element\'s own value through a delay sought back to from the end, however the run is laid out', () => {
    const LATER = '<rect id="s" width="5" height="5" style="animation: k 9s"/>';
    const red = '#ff0000';
    for (const fill of ['', 'forwards']) {
      for (const [count, end] of [[1, 2000], [5, 6000]]) {
        const after = fill ? red : undefined;
        for (const own of ['none', 'url(#l)']) {
          const rest = own === 'none' ? undefined : 'linear-gradient';
          expect(fills(own, 'from, to { fill: red }', `1s linear 1s ${count} ${fill}`, [0, 500, 1500, end + 500, 500, 1500, end + 9000, 0]), `${own} ${count} ${fill}`)
            .toEqual([rest, rest, red, after ?? rest, rest, red, after ?? rest, rest]);
        }
        const { dataAt } = play(`<style>@keyframes k { from { stroke-width: 0 } to { stroke-width: 10 } } #r { animation: k 1s linear 1s ${count} ${fill} }</style>`
          + `<rect id="r" width="5" height="5" stroke="red" stroke-width="7"/>${LATER}`);
        expect([500, 1250, end + 500, 500, end + 500, 0].map((t) => dataAt('r', t).stroke?.width)).toEqual([7, 2.5, fill ? 10 : 7, 7, fill ? 10 : 7, 7]);
      }
    }
  });

  it('gives a stroke of none back after its width and opacity are committed too', () => {
    const { dataAt } = play('<style>@keyframes k { to { stroke: red; stroke-width: 4; stroke-opacity: .5 } } #r { animation: k 1s linear forwards }</style>'
      + '<rect id="r" width="5" height="5"/><rect id="s" width="5" height="5" style="animation: k 9s"/>');
    expect([0, 5000, 100].map((t) => dataAt('r', t).stroke?.paint?.color)).toEqual([undefined, '#ff0000', undefined]);
  });
});

describe('svgClipBinder on several CSS animations of one stroke\'s dashes', () => {
  const FRAMES = '@keyframes two { from { stroke-dasharray: 2 4 } to { stroke-dasharray: 4 8 } } @keyframes three { from { stroke-dasharray: 3 6 9 } to { stroke-dasharray: 6 6 6 } } '
    + '@keyframes solid { from { stroke-dasharray: none } to { stroke-dasharray: 5 5 } } ';
  /** `#p`'s dashes at each time, each pattern as short as it goes. */
  const dashes = (animation: string, times: number[], own = '') => {
    const { dataAt } = play(`<style>${FRAMES}#p { animation: ${animation} }</style><path id="p" d="M0 0L10 0" stroke="black" ${own}/>`);
    return times.map((t) => {
      const dash = (dataAt('p', t).stroke?.dash ?? []).map((d) => Number(d.toFixed(6)));
      const n = dash.findIndex((_, i) => i > 0 && dash.length % i === 0 && dash.every((d, k) => d === dash[k % i]));
      return n > 0 ? dash.slice(0, n) : dash;
    });
  };

  it('plays patterns of different lengths one after another and one over another', () => {
    expect(dashes('two 1s linear, three 1s linear 1s forwards', [500, 1500, 2500, 500])).toEqual([[3, 6], [4.5, 6, 7.5], [6], [3, 6]]);
    expect(dashes('two 2s linear, three 1s linear 500ms', [250, 1000, 1750, 3000], 'stroke-dasharray="1 2 3 4 5"')).toEqual([[2.25, 4.5], [4.5, 6, 7.5], [3.75, 7.5], [1, 2, 3, 4, 5]]);
    expect(dashes('three 1s linear, solid 1s linear 1s', [500, 1250, 1750, 2500, 1250])).toEqual([[4.5, 6, 7.5], [], [5], [], []]);
  });
});
