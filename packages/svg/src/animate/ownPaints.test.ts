import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg } from '../index';
import { serializeCssAnimatedSvg } from './css';
import { serializeSmilAnimatedSvg } from './smil';

const imported = (fill: string) => parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><style>@keyframes k { to { fill: rgb(255 0 0 / .5) } } #r { animation: k 1s linear both }</style>'
  + `<linearGradient id="l"><stop stop-color="red"/><stop offset="1" stop-color="lime"/></linearGradient><rect id="r" width="5" height="5" fill="${fill}"/></svg>`);

describe('an imported animation from an element\'s own paint, written again', () => {
  it('starts from none in CSS and in SMIL', () => {
    const { nodes, clip } = imported('none');
    const warnings: string[] = [];
    const onWarn = (m: string) => { warnings.push(m); };
    const again = parseSvg(serializeCssAnimatedSvg(nodes, clip!, { onWarn }));
    expect(again.warnings).toEqual([]);
    expect((again.clip!.tracks[0] as ClipSampledTrack).keys.map((k) => k.value)).toEqual([[], [1, 0, 0, 0.5], [1, 0, 0, 0.5]]);
    expect(serializeSmilAnimatedSvg(nodes, clip!, { onWarn })).toMatch(/attributeName="fill"[^>]*values="none;rgba\(255, 0, 0, 0\.5\)/);
    expect(warnings).toEqual([]);
  });

  it('starts from none on text, whose own stroke stays as it is', () => {
    const { nodes, clip } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><style>@keyframes k { to { fill: red } } #t { animation: k 1s linear both }</style>'
      + '<text id="t" y="20" fill="none" stroke="blue">a</text></svg>');
    const again = parseSvg(serializeCssAnimatedSvg(nodes, clip!));
    expect((again.clip!.tracks[0] as ClipSampledTrack).keys.map((k) => k.value)).toEqual([[], [1, 0, 0, 1], [1, 0, 0, 1]]);
  });

  it('is skipped with a warning over a gradient, which no track can write', () => {
    const { nodes, clip } = imported('url(#l)');
    const warnings: string[] = [];
    serializeCssAnimatedSvg(nodes, clip!, { onWarn: (m) => { warnings.push(m); } });
    expect(warnings).toEqual([expect.stringContaining('r.fill holds a value CSS cannot write')]);
  });
});
