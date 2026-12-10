import { StrictMode } from 'react';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { asNodeId } from '@weasel-js/core';
import { PTouchLabelDemo } from '../PTouchLabelDemo';

// The demo reads WebUSB support at import; giving it before the import spares a cold re-import under
// vi.resetModules, which ran past the timeout on a loaded node.
vi.hoisted(() => { Object.defineProperty(navigator, 'usb', { value: {}, configurable: true }); });

const printers: { disposed: boolean }[] = [];
const printed: { disposed: boolean }[] = [];
const lbx = vi.hoisted(() => ({ fail: null as Error | null }));
const label = vi.hoisted(() => ({ fail: null as Error | null, renders: 0 }));
const held = vi.hoisted(() => ({ scene: null as import('@weasel-js/core').Scene<unknown, string, unknown> | null }));

vi.mock('@weasel-js/core', async (importOriginal) => {
  const core = await importOriginal<typeof import('@weasel-js/core')>();
  return {
    ...core,
    useScene: (opts: never) => {
      const scene = core.useScene(opts);
      held.scene = scene as never;
      return scene;
    },
  };
});

vi.mock('@weasel-js/p-touch', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/p-touch')>()),
  createBrotherPrinter: () => {
    const printer = { disposed: false, dispose() { printer.disposed = true; } };
    printers.push(printer);
    return printer;
  },
  renderLabel: async () => {
    label.renders++;
    if (label.fail) throw label.fail;
    return { width: 1, height: 1, data: new Uint8ClampedArray(4) };
  },
  printLabel: async ({ printer }: { printer: { disposed: boolean } }) => {
    printed.push({ disposed: printer.disposed });
    return { hasError: false };
  },
  sceneToLbx: async (...args: Parameters<typeof import('@weasel-js/p-touch')['sceneToLbx']>) => {
    if (lbx.fail) throw lbx.fail;
    const real = await vi.importActual<typeof import('@weasel-js/p-touch')>('@weasel-js/p-touch');
    return real.sceneToLbx(...args);
  },
}));

describe('PTouchLabelDemo', () => {
  afterEach(() => { printers.length = 0; printed.length = 0; lbx.fail = null; label.fail = null; label.renders = 0; });
  afterAll(() => { Reflect.deleteProperty(navigator, 'usb'); });

  it('prints with a live printer under StrictMode, whose remount disposes the first one', async () => {
    const { getByRole } = render(<StrictMode><PTouchLabelDemo /></StrictMode>);
    await act(async () => { fireEvent.click(getByRole('button', { name: 'Print' })); });
    expect(printed).toEqual([{ disposed: false }]);
  });

  it('prints the preview\'s image without rendering it again, so the device request stays inside the click', async () => {
    const { getByRole } = render(<PTouchLabelDemo />);
    await act(async () => {});
    const before = label.renders;
    expect(before).toBeGreaterThan(0);
    await act(async () => { fireEvent.click(getByRole('button', { name: 'Print' })); });
    expect(printed).toHaveLength(1);
    expect(label.renders).toBe(before);
  });

  it('shows a failed download on the status line, as it does a failed print', async () => {
    lbx.fail = new Error('no font');
    const { getByRole, findByText } = render(<PTouchLabelDemo />);
    await act(async () => { fireEvent.click(getByRole('button', { name: 'Download .lbx' })); });
    expect(await findByText('Error: no font')).toBeTruthy();
  });

  it('shows a preview that fails to render on the status line', async () => {
    label.fail = new Error('no glyphs');
    const { findByText } = render(<PTouchLabelDemo />);
    expect(await findByText('Error: no glyphs')).toBeTruthy();
  });

  it('clears a failed preview from the status line once a later edit renders', async () => {
    label.fail = new Error('no glyphs');
    const { findByText, queryByText } = render(<PTouchLabelDemo />);
    expect(await findByText('Error: no glyphs')).toBeTruthy();
    label.fail = null;
    const scene = held.scene!;
    const name = scene.get(asNodeId('name'))!;
    await act(async () => { scene.setPose(name.id, { ...(name.pose as object), x: 70 }); });
    expect(queryByText('Error: no glyphs')).toBeNull();
  });

  it('shows a failed download where printing is unavailable', async () => {
    const usb = Object.getOwnPropertyDescriptor(navigator, 'usb')!;
    Reflect.deleteProperty(navigator, 'usb');
    lbx.fail = new Error('no font');
    try {
      const { getByRole, findByText, getByText } = render(<PTouchLabelDemo />);
      expect(getByText('printing needs WebUSB or Web Serial')).toBeTruthy();
      await act(async () => { fireEvent.click(getByRole('button', { name: 'Download .lbx' })); });
      expect(await findByText('Error: no font')).toBeTruthy();
    } finally {
      Object.defineProperty(navigator, 'usb', usb);
    }
  });
});

