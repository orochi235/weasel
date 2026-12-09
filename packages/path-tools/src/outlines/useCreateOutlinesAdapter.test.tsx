import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { DepRegistryProvider, useDepRegistry, type DepRegistry } from '@weasel-js/routing/react';
import { useCreateOutlinesAdapter } from './useCreateOutlinesAdapter';
import type { CreateOutlinesAdapter } from './createOutlines';

const adapter = { getOutline: () => undefined } as unknown as CreateOutlinesAdapter;

let registry: DepRegistry | null = null;

function Host() {
  useCreateOutlinesAdapter(adapter);
  return null;
}

function Reader() {
  registry = useDepRegistry();
  return null;
}

describe('useCreateOutlinesAdapter', () => {
  it('does nothing outside a DepRegistryProvider', () => {
    expect(() => render(<Host />)).not.toThrow();
  });

  it('publishes the adapter inside one', () => {
    render(<DepRegistryProvider><Reader /><Host /></DepRegistryProvider>);
    expect(registry?.get('createOutlinesAdapter')).toBe(adapter);
  });
});
