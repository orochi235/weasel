/**
 * The toolbar's export popover. Marks belong to a target, so any export has to
 * name one — which is why this is a panel and not a bare button.
 */
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { createMarkStore } from '../records/store';
import type { AnnotationsApi, AnnotationTargetInfo, CaptureOptions } from '../types';
import { AnnotationsContext } from './AnnotationsContext';
import { ExportMenu } from './ExportMenu';

const TARGETS: AnnotationTargetInfo[] = [
  { id: 'flat', content: { width: 200, height: 100 } },
  { id: 'shaded', content: { width: 200, height: 100 } },
];

function mount(store: AnnotationsApi | null) {
  return renderWithIcons(
    <AnnotationsContext.Provider value={store}>
      <ExportMenu />
    </AnnotationsContext.Provider>,
  );
}

/** A store whose capture is a spy — the real one needs a browser. */
function spied(): { store: AnnotationsApi; capture: ReturnType<typeof vi.fn> } {
  const store = createMarkStore({ targets: () => TARGETS });
  const capture = vi.fn(async (target: string, opts?: CaptureOptions) => ({
    target,
    blob: new Blob(['x'], { type: 'image/png' }),
    format: opts?.format ?? ('png' as const),
    width: 1,
    height: 1,
  }));
  return { store: { ...store, capture } as AnnotationsApi, capture };
}

const open = () => fireEvent.click(screen.getByRole('button', { name: /export/i }));

// Downloading clicks an anchor at an object URL, which jsdom answers with
// "Not implemented: navigation". The real save is asserted in the browser
// spec; here the claim is only which capture the panel asked for.
beforeAll(() => {
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});

describe('<ExportMenu>', () => {
  it("gives each panel's radios names of its own, so two open panels keep their own choices", () => {
    const { store } = spied();
    renderWithIcons(
      <AnnotationsContext.Provider value={store}>
        <ExportMenu />
        <ExportMenu />
      </AnnotationsContext.Provider>,
    );
    for (const b of screen.getAllByRole('button', { name: /export/i })) fireEvent.click(b);
    const svgs = screen.getAllByRole('radio', { name: 'SVG' }) as HTMLInputElement[];
    expect(svgs).toHaveLength(2);
    const [a, b] = svgs;
    expect(a?.name).not.toBe(b?.name);
  });

  it('renders nothing for a trial whose instrument declares no annotations', () => {
    const { container } = mount(null);
    expect(container).toBeEmptyDOMElement();
  });

  it('offers every target, both formats and the scales', () => {
    mount(spied().store);
    open();
    const targets = screen.getByRole('combobox', { name: /target/i }) as HTMLSelectElement;
    expect([...targets.options].map((o) => o.value)).toEqual(['flat', 'shaded']);
    expect(screen.getByRole('radio', { name: 'PNG' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'SVG' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: '4×' })).toBeTruthy();
  });

  it('captures the target, format and scale the panel is holding', async () => {
    const { store, capture } = spied();
    mount(store);
    open();
    fireEvent.change(screen.getByRole('combobox', { name: /target/i }), {
      target: { value: 'shaded' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'SVG' }));
    fireEvent.click(screen.getByRole('radio', { name: '4×' }));
    fireEvent.click(screen.getByRole('button', { name: /download/i }));
    await waitFor(() =>
      expect(capture).toHaveBeenCalledWith('shaded', { format: 'svg', scale: 4 }),
    );
  });

  it('falls back to a target that still exists once the chosen one is gone', async () => {
    let targets = TARGETS;
    const base = createMarkStore({ targets: () => targets });
    const capture = vi.fn(async (target: string) => ({
      target,
      blob: new Blob(['x'], { type: 'image/png' }),
      format: 'png' as const,
      width: 1,
      height: 1,
    }));
    const store = { ...base, targets: () => targets, capture } as AnnotationsApi;
    const { rerender } = mount(store);
    open();
    fireEvent.change(screen.getByRole('combobox', { name: /target/i }), {
      target: { value: 'shaded' },
    });
    targets = [TARGETS[0] as AnnotationTargetInfo];
    rerender(
      <AnnotationsContext.Provider value={{ ...store }}>
        <ExportMenu />
      </AnnotationsContext.Provider>,
    );
    expect((screen.getByRole('combobox', { name: /target/i }) as HTMLSelectElement).value).toBe(
      'flat',
    );
    fireEvent.click(screen.getByRole('button', { name: /download/i }));
    await waitFor(() => expect(capture).toHaveBeenCalledWith('flat', expect.anything()));
  });

  // jsdom resolves neither var() nor color-mix(), so where the panel mounted
  // is the proxy for whether it reads the lab's tokens at all.
  it('opens inside the lab root, not on the body', () => {
    const { store } = spied();
    renderWithIcons(
      <div className="lk-root" data-wzl-portal-host="" data-testid="lk-root">
        <AnnotationsContext.Provider value={store}>
          <ExportMenu />
        </AnnotationsContext.Provider>
      </div>,
    );
    open();
    const panel = document.querySelector('.lk-export__panel');
    expect(panel?.closest('[data-testid="lk-root"]')).toBe(screen.getByTestId('lk-root'));
  });

  it('says so when a capture fails rather than doing nothing visible', async () => {
    const { store, capture } = spied();
    capture.mockRejectedValueOnce(new Error('the capture canvas is tainted'));
    mount(store);
    open();
    fireEvent.click(screen.getByRole('button', { name: /download/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/tainted/);
  });

  it('starts the clipboard write inside the click, before the capture finishes', async () => {
    const { store, capture } = spied();
    const blob = new Blob(['png'], { type: 'image/png' });
    let finish: () => void = () => {};
    capture.mockImplementationOnce(
      (target: string) =>
        new Promise((resolve) => {
          finish = () => resolve({ target, blob, format: 'png', width: 1, height: 1 });
        }),
    );
    const write = vi.fn(async (_items: { items: Record<string, Promise<Blob>> }[]) => {});
    vi.stubGlobal('navigator', { clipboard: { write } });
    vi.stubGlobal(
      'ClipboardItem',
      class {
        constructor(readonly items: Record<string, Promise<Blob>>) {}
      },
    );
    try {
      mount(store);
      open();
      fireEvent.click(screen.getByRole('button', { name: /copy/i }));
      expect(write).toHaveBeenCalledTimes(1);
      finish();
      expect(await write.mock.calls[0]?.[0][0]?.items['image/png']).toBe(blob);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('says the browser refused the clipboard on a page that has none', async () => {
    vi.stubGlobal('navigator', {});
    try {
      mount(spied().store);
      open();
      fireEvent.click(screen.getByRole('button', { name: /copy/i }));
      expect(await screen.findByRole('alert')).toHaveTextContent(
        /would not let the page write to the clipboard/,
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('<ExportMenu> with a target whose id is the empty string', () => {
  it('captures it', async () => {
    const store = createMarkStore({
      targets: () => [{ id: '', content: { width: 10, height: 10 } }],
    });
    const capture = vi.fn(async (target: string) => ({
      target,
      blob: new Blob(['x'], { type: 'image/png' }),
      format: 'png' as const,
      width: 1,
      height: 1,
    }));
    mount({ ...store, capture } as AnnotationsApi);
    open();
    const download = screen.getByRole('button', { name: /download/i });
    expect(download).not.toBeDisabled();
    fireEvent.click(download);
    await waitFor(() => expect(capture).toHaveBeenCalledWith('', { format: 'png', scale: 2 }));
  });
});

describe('<ExportMenu> with a slow capture', () => {
  function slow() {
    const { store, capture } = spied();
    const pending: { resolve: () => void; reject: (e: Error) => void }[] = [];
    capture.mockImplementation(
      (target: string) =>
        new Promise((resolve, reject) => {
          pending.push({
            resolve: () =>
              resolve({ target, blob: new Blob(['x']), format: 'png', width: 1, height: 1 }),
            reject,
          });
        }),
    );
    return { store, pending };
  }
  const targetBox = () => screen.queryByRole('combobox', { name: /target/i });

  it('leaves a panel opened while an earlier export ran open when that export finishes', async () => {
    const { store, pending } = slow();
    mount(store);
    open();
    fireEvent.click(screen.getByRole('button', { name: /download/i }));
    open();
    await waitFor(() => expect(targetBox()).toBeNull());
    open();
    expect(targetBox()).not.toBeNull();
    pending[0]?.resolve();
    await waitFor(() => expect(screen.getByRole('button', { name: /download/i })).toBeEnabled());
    expect(targetBox()).not.toBeNull();
  });

  it('shows a failure only against the settings the failed export used', async () => {
    const { store, pending } = slow();
    mount(store);
    open();
    fireEvent.click(screen.getByRole('button', { name: /download/i }));
    fireEvent.change(screen.getByRole('combobox', { name: /target/i }), {
      target: { value: 'shaded' },
    });
    pending[0]?.reject(new Error('the capture canvas is tainted'));
    await waitFor(() => expect(screen.getByRole('button', { name: /download/i })).toBeEnabled());
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.change(screen.getByRole('combobox', { name: /target/i }), {
      target: { value: 'flat' },
    });
    expect(screen.getByRole('alert')).toHaveTextContent(/tainted/);
  });

  it('leaves the panel open when the settings changed while the export ran, though the export still lands', async () => {
    const { store, pending } = slow();
    mount(store);
    open();
    fireEvent.click(screen.getByRole('button', { name: /download/i }));
    fireEvent.click(screen.getByRole('radio', { name: 'SVG' }));
    const saves = vi.mocked(HTMLAnchorElement.prototype.click).mock.calls.length;
    pending[0]?.resolve();
    await waitFor(() => expect(screen.getByRole('button', { name: /download/i })).toBeEnabled());
    expect(targetBox()).not.toBeNull();
    expect(vi.mocked(HTMLAnchorElement.prototype.click).mock.calls.length).toBe(saves + 1);
  });

  it("does not show one store's failure in another store's panel for the same target and settings", async () => {
    const first = slow();
    const { rerender } = mount(first.store);
    open();
    fireEvent.click(screen.getByRole('button', { name: /download/i }));
    first.pending[0]?.reject(new Error('the capture canvas is tainted'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/tainted/);
    const second = slow();
    rerender(
      <AnnotationsContext.Provider value={second.store}>
        <ExportMenu />
      </AnnotationsContext.Provider>,
    );
    expect(screen.queryByRole('alert')).toBeNull();
    rerender(
      <AnnotationsContext.Provider value={first.store}>
        <ExportMenu />
      </AnnotationsContext.Provider>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/tainted/);
  });
});
