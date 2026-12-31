import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { DepRegistryProvider, useDepRegistry, type DepRegistry } from '@weasel-js/routing/react';
import { useNotices } from './useNotices';
import type { NoticesDep } from './notices';

const notices: NoticesDep = { warn: () => {} };

describe('useNotices', () => {
  it('does nothing outside a DepRegistryProvider', () => {
    function Host() {
      useNotices(notices);
      return null;
    }
    expect(() => render(<Host />)).not.toThrow();
  });

  it('publishes the notices dep inside one', () => {
    let registry!: DepRegistry;
    function Host() {
      registry = useDepRegistry();
      useNotices(notices);
      return null;
    }
    render(<DepRegistryProvider><Host /></DepRegistryProvider>);
    expect(registry.get('notices')).toBe(notices);
  });
});
