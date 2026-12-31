import { getMarker, registerMarker } from '@weasel-js/stroke';
import { pathFromD } from '@weasel-js/geom';
import { expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';

it('writes a fragment-safe marker ID for a key containing a URL escape', () => {
  const key = 'head%20tip';
  const unregister = registerMarker({ ...getMarker('arrow')!, id: key, inset: 0 });
  try {
    const xml = serializeSvg([{
      kind: 'path', path: pathFromD('M0 0 L50 0'), fill: { kind: 'none' },
      stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, markerEnd: key },
    }]);
    expect(xml).not.toContain('url(#head%20tip)');
    expect(parseSvg(xml).nodes[0]).toMatchObject({ stroke: { markerEnd: key } });
  } finally {
    unregister();
  }
});
