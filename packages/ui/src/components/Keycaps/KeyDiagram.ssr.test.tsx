import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { KeyDiagram } from './KeyDiagram';
import { ShortcutKeys } from './ShortcutKeys';

it('hydrates the server’s legends before switching to native legends', async () => {
  const view = (
    <>
      <KeyDiagram keys={['Escape']} />
      <ShortcutKeys shortcut={{ key: 'k', mod: true }} format={{ legend: 'text' }} />
    </>
  );
  const host = document.createElement('div');
  const platform = vi.spyOn(navigator, 'platform', 'get').mockReturnValue('Win32');
  try {
    host.innerHTML = renderToString(view);
    expect(host.textContent).toContain('⎋');
    expect(host.textContent).toContain('Cmd');
    document.body.append(host);
    const onRecoverableError = vi.fn();
    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => { root = hydrateRoot(host, view, { onRecoverableError }); });
    try {
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(host.textContent).toContain('Esc');
      expect(host.textContent).toContain('Ctrl');
    } finally {
      await act(async () => root.unmount());
    }
  } finally {
    platform.mockRestore();
    host.remove();
  }
});
