/** The panel's hooks on their own, against a stand-in client and transport. */
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import type { DevtoolsClient } from './client';
import type { PanelTransport } from './protocol';
import { DevtoolsPanel } from './DevtoolsPanel';
import { useRootQuery } from './hooks';

afterEach(cleanup);

/** A client whose only part `useRootQuery` touches is its change notices, which never come. */
const quietClient = { onChanged: () => () => {} } as unknown as DevtoolsClient;

/** A promise settled from outside. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: Error) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

describe('useRootQuery', () => {
  it('reads again when dependencies are added and removed', async () => {
    const { result, rerender } = renderHook(
      ({ filter }: { filter?: string }) =>
        useRootQuery(quietClient, 'root', ['scene'], async () => filter ?? 'all', filter ? [filter] : []),
      { initialProps: {} },
    );
    await waitFor(() => expect(result.current.data).toBe('all'));
    rerender({ filter: 'selected' });
    await waitFor(() => expect(result.current.data).toBe('selected'));
    rerender({});
    await waitFor(() => expect(result.current.data).toBe('all'));
  });

  it('drops the previous answer when a dependency changes', async () => {
    const reads = new Map([['a', deferred<string>()], ['b', deferred<string>()]]);
    const { result, rerender } = renderHook(
      ({ id }) => useRootQuery(quietClient, 'root', ['scene'], () => reads.get(id)!.promise, [id]),
      { initialProps: { id: 'a' } },
    );
    reads.get('a')!.resolve('node a');
    await waitFor(() => expect(result.current.data).toBe('node a'));

    rerender({ id: 'b' });
    expect(result.current.data).toBeUndefined();

    reads.get('b')!.reject(new Error('no node b'));
    await waitFor(() => expect(result.current.error).toBe('no node b'));
    expect(result.current.data).toBeUndefined();
  });
});

describe('useDevtoolsClient', () => {
  it('renders on the server as a closed connection', () => {
    const transport: PanelTransport = { send: () => {}, onMessage: () => () => {} };
    expect(renderToString(<DevtoolsPanel transport={transport} />)).toContain('Not connected.');
  });
});
