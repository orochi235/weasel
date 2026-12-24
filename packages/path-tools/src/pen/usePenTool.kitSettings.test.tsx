import { describe, it, expect, vi } from 'vitest';
import { act, render, renderHook } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { KitSettingsProvider, type KitSettingsOverrides } from '@weasel-js/react';
import { createPointerStore } from '@weasel-js/routing/react';
import { createPenPreviewLayer, PEN_CLOSE_HIT_PX } from './penPreviewLayer';
import { usePenTool } from './usePenTool';
import { setup } from './testing/penHarness';

vi.mock('./penPreviewLayer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./penPreviewLayer')>();
  return { ...actual, createPenPreviewLayer: vi.fn(actual.createPenPreviewLayer) };
});

describe('usePenTool preview dots', () => {
  it('hands the layer the provider\'s kit settings', () => {
    vi.mocked(createPenPreviewLayer).mockClear();
    renderHook(() => usePenTool(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <KitSettingsProvider value={{ targets: { penAnchorRadiusPx: 6, penHandleDotRadiusPx: 5, penCloseHintRadiusPx: 11 } }}>
          {children}
        </KitSettingsProvider>
      ),
    });
    const kit = vi.mocked(createPenPreviewLayer).mock.calls[0]![0].kitSettings?.();
    expect([kit?.get('targets.penAnchorRadiusPx'), kit?.get('targets.penHandleDotRadiusPx'), kit?.get('targets.penCloseHintRadiusPx')])
      .toEqual([6, 5, 11]);
  });

  it('hands the layer a store that sets nothing with no provider, so it uses its constants', () => {
    vi.mocked(createPenPreviewLayer).mockClear();
    renderHook(() => usePenTool());
    const kit = vi.mocked(createPenPreviewLayer).mock.calls[0]![0].kitSettings?.();
    expect(kit?.get('targets.penAnchorRadiusPx')).toBeUndefined();
  });
});

describe('usePenTool under settings that change', () => {
  it('renders again, repainting its draft, when a dot radius changes and nothing around it does', () => {
    let renders = 0;
    let change!: (next: KitSettingsOverrides) => void;
    function Pen(): null {
      renders++;
      usePenTool();
      return null;
    }
    const pen = <Pen />;
    function Host() {
      const [value, setValue] = useState<KitSettingsOverrides>({ targets: { penAnchorRadiusPx: 4 } });
      change = setValue;
      return <KitSettingsProvider value={value}>{pen}</KitSettingsProvider>;
    }
    render(<Host />);
    const before = renders;
    act(() => { change({ targets: { penAnchorRadiusPx: 9 } }); });
    expect(renders).toBeGreaterThan(before);
  });

  it('hints the close a click would make at the new reach, under a still pointer', () => {
    const pointer = createPointerStore();
    const p = setup({ deps: { pointer }, kitSettings: { targets: { penCloseHitPx: 8 } } });
    const cursor = p.tool.cursor as () => string;
    p.click(0, 0); p.click(100, 0); p.click(100, 100);
    act(() => { pointer.set({ world: { x: 10, y: 0 }, viewId: null }); });
    expect(p.scratch.closeHintActive).toBe(false);
    p.setKitSettings({ targets: { penCloseHitPx: 12 } });
    expect(p.scratch.closeHintActive).toBe(true);
    expect(cursor()).toBe('pointer');
    p.setKitSettings({ targets: { penCloseHitPx: 8 } });
    expect(p.scratch.closeHintActive).toBe(false);
    p.setKitSettings({ targets: { penCloseHitPx: 12 } });
    p.click(10, 0);
    expect(p.adapter.added.map((a) => a.closed)).toEqual([true]);
  });
});

describe('usePenTool reach', () => {
  /** Whether a click `d` px right of the first of three anchors closes the subpath. */
  const closesAt = (d: number, over: Parameters<typeof setup>[0] = {}) => {
    const p = setup(over);
    p.click(0, 0); p.click(100, 0); p.click(100, 100);
    p.click(d, 0);
    return p.adapter.addNode.mock.calls.length === 1;
  };

  it('closes within targets.penCloseHitPx, else PEN_CLOSE_HIT_PX, and an option beats both', () => {
    expect([closesAt(PEN_CLOSE_HIT_PX - 1), closesAt(PEN_CLOSE_HIT_PX + 1)]).toEqual([true, false]);
    expect(closesAt(15, { kitSettings: { targets: { penCloseHitPx: 20 } } })).toBe(true);
    expect(closesAt(15, { closeHitRadius: 4, kitSettings: { targets: { penCloseHitPx: 20 } } })).toBe(false);
  });
});
