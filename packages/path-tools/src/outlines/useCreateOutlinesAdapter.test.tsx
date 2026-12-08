import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { DepRegistryProvider, useDepRegistry, type DepRegistry } from '@weasel-js/routing/react';
import { useCreateOutlinesAdapter } from './useCreateOutlinesAdapter';
import type { CreateOutlinesAdapter } from './createOutlines';

const adapter = { getOutline: () => undefined } as unknown as CreateOutlinesAdapter;

describe('useCreateOutlinesAdapter', () => {
  it('does nothing outside a DepRegistryProvider', () => {
    function Host() {
      useCreateOutlinesAdapter(adapter);
      return null;
    }
    expect(() => render(<Host />)).not.toThrow();
  });

  it('publishes the adapter inside one', () => {
    let registry!: DepRegistry;
    function Host() {
      registry = useDepRegistry();
      useCreateOutlinesAdapter(adapter);
      return null;
    }
    render(<DepRegistryProvider><Host /></DepRegistryProvider>);
    expect(registry.get('createOutlinesAdapter')).toBe(adapter);
  });
});
