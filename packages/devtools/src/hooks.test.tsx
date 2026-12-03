/** The panel's hooks on their own, against a stand-in client and transport. */
import { describe, it, expect, afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import type { PanelTransport } from './protocol';
import { DevtoolsPanel } from './DevtoolsPanel';

afterEach(cleanup);

describe('useDevtoolsClient', () => {
  it('renders on the server as a closed connection', () => {
    const transport: PanelTransport = { send: () => {}, onMessage: () => () => {} };
    expect(renderToString(<DevtoolsPanel transport={transport} />)).toContain('Not connected.');
  });
});
