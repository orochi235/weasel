import { describe, expect, it } from 'vitest';
import { indexFile } from './indexFile';

const FILE = '/repo/packages/ui/src/Slider.stories.tsx';
const index = (code: string) => indexFile(code, FILE, 'ui/Auto');

describe('indexFile, reading what a story file exports', () => {
  it('reads a CSF2 annotation assigned under a string key', () => {
    const code = `export default { title: 'ui/A' };
export const Primary = () => null;
Primary['storyName'] = 'Compact';
Primary[\`parameters\`] = { forge: { isolate: 'separate document' } };
`;
    expect(index(code).map((e) => [e.name, e.isolate])).toEqual([['Compact', 'separate document']]);
  });
});
