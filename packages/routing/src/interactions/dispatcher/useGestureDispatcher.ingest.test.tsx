/**
 * useGestureDispatcher — external-content ingestion DOM channels (drop,
 * dragover, paste). jsdom has no DragEvent/DataTransfer constructors, so the
 * tests construct plain `Event`s and `Object.assign` the fields the handlers
 * read (`dataTransfer`, `clientX`/`clientY`, `clipboardData`, modifiers).
 */
import { describe, it, expect, vi } from 'vitest';
import { act, waitFor } from '@testing-library/react';
import { renderWithKeys as render } from '@weasel-js/react/testing/giveKeys';
import { useRef } from 'react';
import { ActionsProvider, useActionsRegistry } from '../actions/ActionsProvider';
import type { Action } from '../actions/action';
import { DepRegistryProvider } from '../actions/depRegistry';
import { ActiveToolContextProvider } from '../actions/activeToolContext';
import { eventTaken } from './dispatchCore';
import { useGestureDispatcher } from './useGestureDispatcher';
import type { IngestItem } from '@weasel-js/gestures';

function Probe({ actionDef, unmapped = false }: { actionDef: Action; unmapped?: boolean }) {
  const registry = useActionsRegistry();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  registry?.register(actionDef);
  useGestureDispatcher({
    canvasRef,
    actions: registry!,
    entriesById: new Map(),
    ...(unmapped ? { clientToWorld: () => null } : {}),
  });
  return <canvas ref={canvasRef} />;
}

function Harness({ children }: { children: React.ReactNode }) {
  return (
    <DepRegistryProvider>
      <ActiveToolContextProvider>
        <ActionsProvider>{children}</ActionsProvider>
      </ActiveToolContextProvider>
    </DepRegistryProvider>
  );
}

/** Immediate probe action whose `run` captures the merged params. */
function makeProbeAction(
  binding: Action['defaultBinding'],
  spy: (params: Record<string, unknown> | undefined) => void,
): Action {
  return {
    id: 'ingest-probe',
    label: 'Ingest probe',
    defaultBinding: binding,
    invoker: { timing: 'immediate', run: (_deps, params) => spy(params) },
  };
}

/** Build a drop Event with the fields the handler reads assigned on. */
function makeDropEvent(
  fields: Record<string, unknown>,
  type = 'drop',
): Event {
  const e = new Event(type, { bubbles: true, cancelable: true });
  Object.assign(e, fields);
  return e;
}

/** What a browser says of a dragged PNG before the drop. */
const pngDrag = { items: [{ kind: 'file', type: 'image/png', getAsFile: () => null }], files: [], types: ['Files'] };

/** Flush the itemsFromDataTransfer materialization microtasks. */
async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

describe('useGestureDispatcher — ingest channels', () => {
  it('drop dispatches the bound action with items + world point', async () => {
    const spy = vi.fn();
    const action = makeProbeAction([{ kind: 'drop' }], spy);
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;

    const file = new File(['x'], 'a.png', { type: 'image/png' });
    const ev = makeDropEvent({
      dataTransfer: { items: [], files: [file] },
      clientX: 12,
      clientY: 34,
      altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    });
    act(() => { canvas.dispatchEvent(ev); });

    await waitFor(() => {
      expect(spy).toHaveBeenCalledTimes(1);
    });
    const params = spy.mock.calls[0][0] as Record<string, unknown>;
    const items = params.items as IngestItem[];
    expect(items).toHaveLength(1);
    expect(items[0].mime).toBe('image/png');
    expect(params.via).toBe('drop');
    expect(params.world).toEqual({ x: 12, y: 34 });
  });

  it('lets the drop gate inspect a readable file before claiming the drop', async () => {
    const run = vi.fn();
    const action: Action = {
      ...makeProbeAction({ kind: 'drop' }, run),
      enabled: (_deps, _point, carried) => carried?.items.some((item) =>
        item.kind === 'file' && item.file.name.endsWith('.project')) ? true : 'not-applicable',
    };
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    const file = new File(['x'], 'art.project');
    const drop = makeDropEvent({ dataTransfer: { items: [], files: [file] }, clientX: 0, clientY: 0 });
    act(() => { canvas.dispatchEvent(drop); });
    expect(drop.defaultPrevented).toBe(true);
    await flushMicrotasks();
    expect(run).toHaveBeenCalledOnce();
  });

  it('withdraws drop acceptance when a source disallows copying', () => {
    const action = makeProbeAction({ kind: 'drop' }, vi.fn());
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    const dragOver = (effectAllowed: string) => {
      const event = makeDropEvent({ dataTransfer: { ...pngDrag, effectAllowed } }, 'dragover');
      act(() => { canvas.dispatchEvent(event); });
      return event;
    };
    expect(dragOver('copyMove').defaultPrevented).toBe(true);
    expect(canvas.classList.contains('weasel-dropover')).toBe(true);
    expect(dragOver('move').defaultPrevented).toBe(false);
    expect(canvas.classList.contains('weasel-dropover')).toBe(false);
  });

  it.each([['none', true], ['move', false]])('a drop whose source allows %s is taken: %s', async (effectAllowed, taken) => {
    const run = vi.fn();
    const { container } = render(<Harness><Probe actionDef={makeProbeAction({ kind: 'drop' }, run)} /></Harness>);
    const drop = makeDropEvent({
      dataTransfer: { items: [], files: [new File(['x'], 'a.png', { type: 'image/png' })], effectAllowed },
      clientX: 0, clientY: 0,
    });
    act(() => { container.querySelector('canvas')!.dispatchEvent(drop); });
    await flushMicrotasks();
    expect(drop.defaultPrevented).toBe(taken);
    expect(run).toHaveBeenCalledTimes(taken ? 1 : 0);
  });

  it('dragover adds the dropover class; dragleave and drop remove it', async () => {
    const spy = vi.fn();
    const action = makeProbeAction([{ kind: 'drop' }], spy);
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;

    // dragover with a dataTransfer → class added
    act(() => {
      canvas.dispatchEvent(makeDropEvent({ dataTransfer: { ...pngDrag } }, 'dragover'));
    });
    expect(canvas.classList.contains('weasel-dropover')).toBe(true);

    // dragleave → removed
    act(() => { canvas.dispatchEvent(makeDropEvent({}, 'dragleave')); });
    expect(canvas.classList.contains('weasel-dropover')).toBe(false);

    // dragover then drop (one with nothing in it is fine) → removed after drop
    act(() => {
      canvas.dispatchEvent(makeDropEvent({ dataTransfer: { ...pngDrag } }, 'dragover'));
    });
    expect(canvas.classList.contains('weasel-dropover')).toBe(true);
    act(() => {
      canvas.dispatchEvent(makeDropEvent({ dataTransfer: { items: [], files: [] } }));
    });
    expect(canvas.classList.contains('weasel-dropover')).toBe(false);
    await flushMicrotasks();
  });

  it('clears drop-over when leaving after a drag target was removed', () => {
    const action = makeProbeAction({ kind: 'drop' }, vi.fn());
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    const child = document.createElement('span');
    canvas.append(child);
    const enter = () => makeDropEvent({ dataTransfer: { ...pngDrag } }, 'dragenter');
    act(() => {
      canvas.dispatchEvent(enter());
      child.dispatchEvent(enter());
      canvas.dispatchEvent(makeDropEvent({ relatedTarget: child }, 'dragleave'));
      child.remove();
      canvas.dispatchEvent(enter());
    });
    expect(canvas.classList.contains('weasel-dropover')).toBe(true);
    act(() => { canvas.dispatchEvent(makeDropEvent({}, 'dragleave')); });
    expect(canvas.classList.contains('weasel-dropover')).toBe(false);
  });

  it('dragover without dataTransfer does nothing', () => {
    const spy = vi.fn();
    const action = makeProbeAction([{ kind: 'drop' }], spy);
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;

    const ev = makeDropEvent({}, 'dragover');
    act(() => { canvas.dispatchEvent(ev); });
    expect(canvas.classList.contains('weasel-dropover')).toBe(false);
    expect(ev.defaultPrevented).toBe(false);
  });

  it('paste dispatches with items and no point', async () => {
    const spy = vi.fn();
    const action = makeProbeAction([{ kind: 'paste' }], spy);
    render(<Harness><Probe actionDef={action} /></Harness>);

    const file = new File(['x'], 'a.png', { type: 'image/png' });
    const ev = new Event('paste', { cancelable: true });
    Object.assign(ev, { clipboardData: { files: [file], getData: () => '' } });
    act(() => { window.dispatchEvent(ev); });

    await waitFor(() => {
      expect(spy).toHaveBeenCalledTimes(1);
    });
    const params = spy.mock.calls[0][0] as Record<string, unknown>;
    const items = params.items as IngestItem[];
    expect(items).toHaveLength(1);
    expect(params.via).toBe('paste');
    expect(params.world).toBeUndefined();
  });

  it('paste from an editable target is ignored', async () => {
    const spy = vi.fn();
    const action = makeProbeAction([{ kind: 'paste' }], spy);
    render(<Harness><Probe actionDef={action} /></Harness>);

    const input = document.createElement('input');
    document.body.appendChild(input);
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    const ev = new Event('paste', { bubbles: true, cancelable: true });
    Object.assign(ev, { clipboardData: { files: [file], getData: () => '' } });
    act(() => { input.dispatchEvent(ev); });
    await flushMicrotasks();
    expect(spy).not.toHaveBeenCalled();
    document.body.removeChild(input);
  });

  it('empty drop dispatches nothing', async () => {
    const spy = vi.fn();
    const action = makeProbeAction([{ kind: 'drop' }], spy);
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;

    act(() => {
      canvas.dispatchEvent(makeDropEvent({
        dataTransfer: { items: [], files: [] },
        clientX: 5,
        clientY: 5,
      }));
    });
    await flushMicrotasks();
    expect(spy).not.toHaveBeenCalled();
  });

  it('preventDefault fires on handled paste, not on empty clipboard', async () => {
    const spy = vi.fn();
    const action = makeProbeAction([{ kind: 'paste' }], spy);
    render(<Harness><Probe actionDef={action} /></Harness>);

    const file = new File(['x'], 'a.png', { type: 'image/png' });
    const withItems = new Event('paste', { cancelable: true });
    Object.assign(withItems, { clipboardData: { files: [file], getData: () => '' } });
    act(() => { window.dispatchEvent(withItems); });
    expect(withItems.defaultPrevented).toBe(true);

    const empty = new Event('paste', { cancelable: true });
    Object.assign(empty, { clipboardData: { files: [], getData: () => '' } });
    act(() => { window.dispatchEvent(empty); });
    expect(empty.defaultPrevented).toBe(false);
    await flushMicrotasks();
  });

  it('leaves an unhandled paste to the page', async () => {
    const spy = vi.fn();
    // Bound to `image/*` only, so a text paste carries items but matches
    // nothing — the page keeps its default.
    const action = makeProbeAction([{ kind: 'paste', types: ['image/*'] }], spy);
    render(<Harness><Probe actionDef={action} /></Harness>);

    const ev = new Event('paste', { cancelable: true });
    Object.assign(ev, {
      clipboardData: { files: [], getData: (t: string) => (t === 'text/plain' ? 'hi' : '') },
    });
    act(() => { window.dispatchEvent(ev); });
    expect(spy).not.toHaveBeenCalled();
    expect(ev.defaultPrevented).toBe(false);
    await flushMicrotasks();
  });
});

describe('useGestureDispatcher — which drags a canvas accepts', () => {
  /** A dragover as a browser sends it: each item's kind and type, no contents. */
  function dragOver(canvas: Element, items: { kind: string; type: string }[], types: string[] = []): Event {
    const ev = makeDropEvent({
      // Unreadable, as a browser keeps a dragged file until the drop.
      dataTransfer: { items: items.map((i) => ({ ...i, getAsFile: () => null })), files: [], types, dropEffect: 'none' },
      clientX: 5, clientY: 5,
      altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    }, 'dragover');
    act(() => { canvas.dispatchEvent(ev); });
    return ev;
  }

  function mount(binding: Action['defaultBinding']): Element {
    const action = makeProbeAction(binding, vi.fn());
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    return container.querySelector('canvas')!;
  }

  it('is no drop target when nothing binds a drop', () => {
    const canvas = mount([{ kind: 'paste' }]);
    const ev = dragOver(canvas, [{ kind: 'file', type: 'image/png' }]);
    expect(ev.defaultPrevented).toBe(false);
    expect(canvas.classList.contains('weasel-dropover')).toBe(false);
    expect((ev as unknown as DragEvent).dataTransfer!.dropEffect).toBe('none');
  });

  it('accepts a drag whose type a drop binding names, and refuses one it does not', () => {
    const canvas = mount([{ kind: 'drop', types: ['image/*'] }]);
    const text = dragOver(canvas, [{ kind: 'string', type: 'text/plain' }]);
    expect(text.defaultPrevented).toBe(false);
    expect(canvas.classList.contains('weasel-dropover')).toBe(false);
    const image = dragOver(canvas, [{ kind: 'file', type: 'image/png' }]);
    expect(image.defaultPrevented).toBe(true);
    expect(canvas.classList.contains('weasel-dropover')).toBe(true);
  });

  it('leaves a drag of only an unadmitted type to the page, though its binding names no types', () => {
    const canvas = mount([{ kind: 'drop' }]);
    const items = [{ kind: 'string', type: 'application/x-app-row' }];
    const over = dragOver(canvas, items, ['application/x-app-row']);
    expect(over.defaultPrevented).toBe(false);
    expect(canvas.classList.contains('weasel-dropover')).toBe(false);
    const drop = makeDropEvent({ dataTransfer: { items, files: [], types: ['application/x-app-row'] }, clientX: 5, clientY: 5 });
    act(() => { canvas.dispatchEvent(drop); });
    expect(drop.defaultPrevented).toBe(false);
  });

  it('drops the class when the drag turns into one it refuses', () => {
    const canvas = mount([{ kind: 'drop', types: ['image/*'] }]);
    dragOver(canvas, [{ kind: 'file', type: 'image/png' }]);
    dragOver(canvas, [{ kind: 'string', type: 'text/plain' }]);
    expect(canvas.classList.contains('weasel-dropover')).toBe(false);
  });

  it('leaves a drop of a type no binding names to the page, as its dragover was', async () => {
    const spy = vi.fn();
    const { container } = render(<Harness><Probe actionDef={makeProbeAction([{ kind: 'drop', types: ['image/*'] }], spy)} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    const ev = makeDropEvent({
      dataTransfer: { items: [{ kind: 'string', type: 'text/plain' }], getData: () => 'hi', files: [], types: ['text/plain'] },
      clientX: 5, clientY: 5,
      altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    });
    act(() => { canvas.dispatchEvent(ev); });
    await flushMicrotasks();
    expect(ev.defaultPrevented).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  // Firefox names a dragged file `application/x-moz-file` until it is dropped,
  // and a browser may name only `Files`. Neither says the file is not an image.
  it('accepts a file whose type the browser withholds until the drop', () => {
    const canvas = mount([{ kind: 'drop', types: ['image/*'] }]);
    expect(dragOver(canvas, [{ kind: 'file', type: 'application/x-moz-file' }]).defaultPrevented).toBe(true);
    expect(dragOver(canvas, [{ kind: 'file', type: '' }]).defaultPrevented).toBe(true);
    expect(dragOver(canvas, [], ['Files']).defaultPrevented).toBe(true);
  });

  it.each(['https://example.com/art', 'invalid'])('checks readable drop text against the gate: %s', (text) => {
    const run = vi.fn();
    const action: Action = {
      ...makeProbeAction({ kind: 'drop' }, run),
      enabled: (_deps, _point, carried) => carried?.items.some((item) =>
        item.kind === 'string' ? item.text.startsWith('https://') : item.kind === undefined && item.pending === 'string')
        ? true : 'not-applicable',
    };
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    const dataTransfer = { items: [{ kind: 'string', type: 'text/plain' }], getData: () => text, files: [], types: ['text/plain'] };
    const over = makeDropEvent({ dataTransfer, clientX: 0, clientY: 0 }, 'dragover');
    const drop = makeDropEvent({ dataTransfer, clientX: 0, clientY: 0 });
    act(() => { canvas.dispatchEvent(over); canvas.dispatchEvent(drop); });
    expect(over.defaultPrevented).toBe(true);
    expect(drop.defaultPrevented).toBe(true);
    expect(run).toHaveBeenCalledTimes(text.startsWith('https://') ? 1 : 0);
  });

  it('keeps a provisionally accepted file drop from navigating when its MIME is refused', () => {
    const run = vi.fn();
    const action = makeProbeAction({ kind: 'drop', types: ['image/*'] }, run);
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    const over = makeDropEvent({ dataTransfer: { items: [], files: [], types: ['Files'] }, clientX: 0, clientY: 0 }, 'dragover');
    const file = new File(['x'], 'x.pdf', { type: 'application/pdf' });
    const drop = makeDropEvent({ dataTransfer: { items: [], files: [file], types: ['Files'] }, clientX: 0, clientY: 0 });
    act(() => { canvas.dispatchEvent(over); canvas.dispatchEvent(drop); });
    expect(over.defaultPrevented).toBe(true);
    expect(drop.defaultPrevented).toBe(true);
    expect(run).not.toHaveBeenCalled();
    expect(eventTaken(drop)).toBe(false);
  });

  it('leaves an unmapped drop to the page', () => {
    const action = makeProbeAction({ kind: 'drop' }, vi.fn());
    const { container } = render(<Harness><Probe actionDef={action} unmapped /></Harness>);
    const drop = makeDropEvent({ dataTransfer: pngDrag, clientX: 0, clientY: 0 });
    act(() => { container.querySelector('canvas')!.dispatchEvent(drop); });
    expect(drop.defaultPrevented).toBe(false);
    expect(eventTaken(drop)).toBe(false);
  });

  it.each([false, true])('leaves a passed drop unclaimed after dragover acceptance %s', (accepted) => {
    const run = vi.fn(() => 'pass' as const);
    const action: Action = {
      ...makeProbeAction({ kind: 'drop' }, vi.fn()),
      invoker: { timing: 'immediate', run },
    };
    const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    const file = new File(['x'], 'x.png', { type: 'image/png' });
    const drop = makeDropEvent({ dataTransfer: { items: [], files: [file] }, clientX: 0, clientY: 0 });
    act(() => {
      if (accepted) canvas.dispatchEvent(makeDropEvent({ dataTransfer: pngDrag, clientX: 0, clientY: 0 }, 'dragover'));
      canvas.dispatchEvent(drop);
    });
    expect(run).toHaveBeenCalledOnce();
    expect(eventTaken(drop)).toBe(false);
    expect(drop.defaultPrevented).toBe(accepted);
  });

  it('logs a drop whose items fail to read, without propagating the read error', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const action = makeProbeAction([{ kind: 'drop' }], vi.fn());
      const { container } = render(<Harness><Probe actionDef={action} /></Harness>);
      const canvas = container.querySelector('canvas')!;
      const denied = { kind: 'string', type: 'text/plain' };
      act(() => { canvas.dispatchEvent(makeDropEvent({ dataTransfer: { items: [denied], getData: () => { throw new Error('denied'); }, files: [], types: ['text/plain'] } })); });
      await waitFor(() => {
        expect(error.mock.calls.some(([m]) => String(m).startsWith('weasel dispatcher'))).toBe(true);
      });
    } finally {
      error.mockRestore();
    }
  });
});

describe('two dispatchers on one canvas', () => {
  function Pair({ actionDef }: { actionDef: Action }) {
    const registry = useActionsRegistry();
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    registry?.register(actionDef);
    useGestureDispatcher({ canvasRef, actions: registry!, entriesById: new Map() });
    useGestureDispatcher({ canvasRef, actions: registry!, entriesById: new Map() });
    return <canvas ref={canvasRef} />;
  }

  it('keeps the dropover class the first one set, when the second hears the drag it took', () => {
    const { container } = render(<Harness><Pair actionDef={makeProbeAction([{ kind: 'drop' }], vi.fn())} /></Harness>);
    const canvas = container.querySelector('canvas')!;
    act(() => { canvas.dispatchEvent(makeDropEvent({ dataTransfer: { ...pngDrag } }, 'dragover')); });
    expect(canvas.classList.contains('weasel-dropover')).toBe(true);
    act(() => { canvas.dispatchEvent(makeDropEvent({}, 'dragleave')); });
    expect(canvas.classList.contains('weasel-dropover')).toBe(false);
  });
});
