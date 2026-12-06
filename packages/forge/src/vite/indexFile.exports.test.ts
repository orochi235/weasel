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

  it('leaves out a CSF export the loader skips for being a primitive', () => {
    const code = `export default { title: 'ui/A' };
const LIMIT = 3;
export const DefaultCount = 3;
export const Label = \`count\`;
export const Limit = LIMIT;
export const Negative = -1;
export const Nothing = undefined;
export const Empty = null;
export const Primary = {};
export const Fn = () => null;
`;
    expect(index(code).map((e) => e.exportName)).toEqual(['Primary', 'Fn']);
  });
});
