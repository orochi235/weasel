/** An OS drag is matched on its item types while in flight; the action's `enabled` reads the real items at the drop. */
import { describe, expect, it, vi } from 'vitest';
import { act, render, waitFor } from '@testing-library/react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useGestureDispatcher } from '../useGestureDispatcher';
import { ActiveToolContextProvider } from '../../actions/activeToolContext';
import { DepRegistryProvider } from '../../actions/depRegistry';
import { ActionsProvider, useActionsRegistry } from '../../actions/ActionsProvider';

/** A canvas whose drop action is enabled only for a real file under 10 bytes. */
function SmallFiles({ run }: { run: () => void }): ReactNode {
  const registry = useActionsRegistry()!;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => registry.register({
    id: 'test.drop', label: 'drop', defaultBinding: { kind: 'drop' },
    enabled: (_deps, _at, carried) => (carried?.items.every((it) => 'file' in it && it.file.size < 10) ? true : 'too big'),
    invoker: { timing: 'immediate', run: () => run() },
  }), [registry, run]);
  useGestureDispatcher({ canvasRef, actions: registry, entriesById: new Map() });
  return <canvas ref={canvasRef} />;
}

const dragEvent = (type: string): Event => Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
  dataTransfer: { items: [], files: [new File(['x'], 'a.png', { type: 'image/png' })], dropEffect: 'none' },
  clientX: 0, clientY: 0, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
});

describe('an OS drag whose action checks the file it carries', () => {
  it('is taken while in flight, and the action reads the real file at the drop', async () => {
    const run = vi.fn();
    render(<DepRegistryProvider><ActionsProvider><ActiveToolContextProvider><SmallFiles run={run} /></ActiveToolContextProvider></ActionsProvider></DepRegistryProvider>);
    const canvas = document.querySelector('canvas')!;
    const over = dragEvent('dragover');
    act(() => { canvas.dispatchEvent(over); });
    expect(over.defaultPrevented).toBe(true);
    act(() => { canvas.dispatchEvent(dragEvent('drop')); });
    await waitFor(() => { expect(run).toHaveBeenCalledTimes(1); });
  });
});
