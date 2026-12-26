import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg } from '../read/parse';
import type { SvgPathNode } from '../types';

const parse = (body: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`);
const shape = (set: string): string => `<path d="M0 0H10V10" stroke="black" ${set}/>`;
const REF = 'caf%C3%A9';

describe('a percent-encoded reference to an element in the document', () => {
  it('draws the target of a <use>', () => {
    const { nodes, warnings } = parse(`<defs><rect id="café" width="10" height="10"/></defs><use href="#${REF}"/>`);
    expect(nodes).toHaveLength(1);
    expect(warnings).toEqual([]);
  });

  it('paints with the gradient it names, and with the stops that one takes from another', () => {
    const { nodes, warnings } = parse('<linearGradient id="café"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient>'
      + `<linearGradient id="thé" href="#${REF}"/>${shape('fill="url(#th%C3%A9)"')}`);
    expect((nodes[0] as SvgPathNode).fill).toMatchObject({ kind: 'gradient', paint: { stops: [{}, {}] } });
    expect(warnings).toEqual([]);
  });

  it('cuts by the clip and draws the marker it names', () => {
    const { nodes, warnings } = parse('<clipPath id="café"><rect width="5" height="5"/></clipPath><marker id="thé"><path d="M0 0L1 1L0 2Z"/></marker>'
      + shape(`clip-path="url(#${REF})" marker-end="url(#th%C3%A9)"`));
    expect(nodes[0]).toMatchObject({ kind: 'group', clip: {}, children: [{ stroke: { markerEnd: { drawing: {} } } }] });
    expect(warnings).toEqual([]);
  });

  it('moves the target of an animation along the path of its <mpath>', () => {
    const { clip, warnings } = parse(`<path id="thé" d="M0 0H50"/><rect id="café" width="10" height="10"/>`
      + `<animateMotion href="#${REF}" dur="1s"><mpath href="#th%C3%A9"/></animateMotion>`);
    expect((clip!.tracks[0] as ClipSampledTrack).target).toContain('café');
    expect(warnings).toEqual([]);
  });

  it('finds an id that holds a % as it is written', () => {
    expect(parse('<defs><rect id="50%" width="10" height="10"/><rect id="a%20b" width="20" height="10"/><rect id="a b" width="30" height="10"/></defs>'
      + '<use href="#50%"/><use href="#a%20b"/>').nodes).toMatchObject([{ path: { width: 10 } }, { path: { width: 20 } }]);
  });
});
