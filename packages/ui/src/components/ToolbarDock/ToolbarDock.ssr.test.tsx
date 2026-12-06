import { describe, expect, it, vi } from 'vitest';
import { act } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { ToolbarDock } from './ToolbarDock';
import type { DockBar, DockSpec, ToolbarLayout } from './layout';

const docks: DockSpec[] = [{ id: 'top', edge: 'top' }];
const bars: DockBar[] = [{ id: 'file', label: 'File', docks: ['top'], render: () => <span>File bar</span> }];
const layout: ToolbarLayout = { docks: { top: [['file']] }, floating: {} };
const dock = () => (
  <ToolbarDock docks={docks} bars={bars} layout={layout} movable onLayoutChange={() => {}}>
    <div>workspace</div>
  </ToolbarDock>
);

describe('ToolbarDock on the server', () => {
  it('renders its docks and workspace, and hydrates to the same, drawing its bars once mounted', async () => {
    const make = vi.spyOn(document, 'createElement');
    const html = renderToString(dock());
    expect(make).not.toHaveBeenCalled();
    make.mockRestore();
    expect(html).toContain('data-dock="top"');
    expect(html).toContain('workspace');
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.append(host);
    const onRecoverableError = vi.fn();
    const root = await act(async () => hydrateRoot(host, dock(), { onRecoverableError }));
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(host.querySelector('[data-dock-bar="file"]')).toHaveTextContent('File bar');
    act(() => root.unmount());
    host.remove();
  });
});
