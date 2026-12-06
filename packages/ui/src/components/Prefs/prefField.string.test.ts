import type { PrefLeaf } from '@weasel-js/prefs';
import { expect, it } from 'vitest';
import { prefFieldProps } from './prefField';

it('shows stored text longer than its maxLength cut as the schema reads it, never splitting a surrogate pair', () => {
  const leaf = { kind: 'string', name: 'Name', description: '', default: '', maxLength: 3 } as PrefLeaf;
  expect(prefFieldProps(leaf, { value: 'ab😀', setValue: () => {} })).toMatchObject({ value: 'ab' });
  expect(prefFieldProps(leaf, { value: 'abcd', setValue: () => {} })).toMatchObject({ value: 'abc' });
});
