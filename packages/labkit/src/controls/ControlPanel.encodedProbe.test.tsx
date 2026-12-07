import { screen } from '@testing-library/react';
import type { PrefLeaf } from '@weasel-js/prefs';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it } from 'vitest';
import { f } from '../config/builder';
import { resolveConfigSchema } from '../config/resolve';
import { ControlPanel } from './ControlPanel';

/** Stored as `{ mode }`, which its reader expects to find. */
const mode = {
  kind: 'enum',
  name: 'Mode',
  description: '',
  default: 'a',
  options: [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
  ],
  encoding: {
    read: (v: { mode: string }) => v.mode,
    write: (option: string) => ({ mode: option }),
  },
} as unknown as PrefLeaf;

describe('<ControlPanel> deciding which leaves pair', () => {
  it('never reads an encoded leaf from a value the config does not hold', () => {
    const schema = resolveConfigSchema(f.prefs({ name: '', members: { style: mode } }), []);
    renderWithIcons(
      <ControlPanel schema={schema} config={{ style: { mode: 'b' } }} setConfig={() => {}} />,
    );
    expect(screen.getByText('Mode')).toBeTruthy();
  });
});
