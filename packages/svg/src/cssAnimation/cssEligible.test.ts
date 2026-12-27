import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg } from '../read/parse';

const moved = (css: string, body: string) => {
  const { clip, warnings } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style>${body}</svg>`);
  return { targets: clip?.tracks.map((t) => (t as ClipSampledTrack).target) ?? [], warnings };
};

describe('the properties a keyframe moves', () => {
  it('passes over an attribute that is no CSS property of the element', () => {
    const grow = '@keyframes grow { to { r: 20px; x: 50px; x2: 40px; points: 0 0; stroke-width: 3px } } #r { animation: grow 1s forwards }';
    expect(moved(grow, '<circle id="r" r="10"/>')).toEqual({ targets: ['r.r', 'r.stroke-width'], warnings: [] });
    expect(moved(grow, '<line id="r" x2="10" stroke="red"/>')).toEqual({ targets: ['r.stroke-width'], warnings: [] });
  });

  it('takes each longhand a shorthand in a keyframe sets, the later of the two standing', () => {
    const text = (frames: string, attrs = 'font-family="serif"') => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><style>@keyframes f { ${frames} } #r { animation: f 1s linear both }</style><text id="r" y="9" ${attrs}>a</text></svg>`);
    const sizes = (frames: string) => (text(frames).clip!.tracks as ClipSampledTrack[]).map((t) => [t.target, t.keys.map((k) => k.value)]);
    expect(sizes('from { font: 16px serif } to { font: 32px serif }')).toEqual([['r.font-size', [16, 32]]]);
    expect(sizes('from { font-size: 9px; font: 16px serif } to { font: 32px serif; font-size: 20px }')).toEqual([['r.font-size', [16, 20]]]);
    expect(text('from { font: 16px serif } to { font: 32px serif }').warnings).toEqual([]);
    expect(text('from { font: bold 16px serif } to { font: 32px serif }').warnings).toEqual(['#r\'s "f" moves font-weight, which the import does not carry']);
    const [track] = text('from { opacity: 0; animation: x 9s ease-in } to { opacity: 1 }').clip!.tracks as ClipSampledTrack[];
    expect(track.keys[1].easing).toEqual({ bezier: [0.42, 0, 1, 1] });
  });

  it('leaves a property an important declaration sets', () => {
    const fade = '@keyframes f { from { opacity: 0; font-size: 1px; transform: scale(2) } to { opacity: 1; font-size: 9px; transform: none } } #r { animation: f 1s both }';
    const text = (style = '', css = '') => moved(`${fade}${css}`, `<text id="r" y="9" style="${style}">a</text>`).targets.map((t) => t!.split('.')[1]);
    expect(text()).toEqual(['opacity', 'font-size', 'transform']);
    expect(text('opacity: .5')).toEqual(['opacity', 'font-size', 'transform']);
    expect(text('opacity: .5 !important')).toEqual(['font-size', 'transform']);
    expect(text('opacity: .5', 'text { opacity: .2 !important }')).toEqual(['font-size', 'transform']);
    expect(text('font: 12px serif !important')).toEqual(['opacity', 'transform']);
    expect(text('transform: none !important')).toEqual(['opacity', 'font-size']);
  });
});
