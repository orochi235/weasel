import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { describe, expect, it } from 'vitest';
import type { IconTable } from '../index';
import { IconRegistryProvider, IconRegistryScope, useIconGlyph } from '../react';

const parentTable: IconTable = {
  namespace: 'core', owner: '@weasel-js/core',
  icons: { undo: { body: '<path d="p"/>', group: 'History', tags: [] } },
};
const ownTable: IconTable = {
  namespace: 'core', owner: '@weasel-js/core',
  icons: { undo: { body: '<path d="o"/>', group: 'History', tags: [] } },
};

describe('icon registry scope', () => {
  it('keeps drawing from its parent until the registry it switches to holds its icons', () => {
    const seen: string[] = [];
    function Probe() {
      seen.push(useIconGlyph('core:undo')?.body ?? 'none');
      return null;
    }
    const tree = (icons?: IconTable) => (
      <StrictMode>
        <IconRegistryProvider icons={parentTable}>
          <IconRegistryScope icons={icons}><Probe /></IconRegistryScope>
        </IconRegistryProvider>
      </StrictMode>
    );
    const { rerender } = render(tree());
    rerender(tree(ownTable));
    expect(seen).not.toContain('none');
    expect(seen.at(-1)).toBe('<path d="o"/>');
    rerender(tree());
    expect(seen.at(-1)).toBe('<path d="p"/>');
  });
});
