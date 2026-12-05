import { render, screen } from '@testing-library/react';
import type { PrefLeaf } from '@weasel-js/prefs';
import { withIcons } from '@weasel-js/ui/testing/withIcons';
import { describe, expect, it } from 'vitest';
import { CurveRow } from './CurveRow';

describe('a disabled f.curve row', () => {
  it('tells why it is disabled, by the reason its leaf gives', () => {
    const leaf = {
      kind: 'curve',
      name: 'Falloff',
      description: '',
      default: [0, 0, 1, 1],
      disabledReason: 'Turn on falloff first',
    } as unknown as PrefLeaf;
    render(
      <CurveRow
        leaf={leaf}
        value={[0, 0, 1, 1]}
        write={() => {}}
        draft={undefined}
        disabled
        row={{ label: 'Falloff' }}
      />,
      { wrapper: withIcons },
    );
    expect(screen.getByRole('group', { description: 'Turn on falloff first' })).toBeInTheDocument();
  });
});
