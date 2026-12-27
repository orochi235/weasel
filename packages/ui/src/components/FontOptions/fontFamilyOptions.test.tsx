/**
 * The registry is stubbed rather than populated: `registerFont` needs a
 * `fetch` + `createImageBitmap` pair to bake an atlas, and none of that
 * exercises what the builder decides. What it decides is what to do with
 * the registry's *report* — which families to offer, and what to say about a
 * value the registry can't back.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';

const listAtlasFonts = vi.fn();
const listCanvasFonts = vi.fn();
const listFontOutlines = vi.fn();
const resolveFontVariant = vi.fn();
const faces = { generation: 0, listeners: new Set<() => void>() };

vi.mock('@weasel-js/font', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@weasel-js/font')>()),
  listAtlasFonts: () => listAtlasFonts(),
  listCanvasFonts: () => listCanvasFonts(),
  listFontOutlines: () => listFontOutlines(),
  resolveFontVariant: (...args: unknown[]) => resolveFontVariant(...args),
  faceGeneration: () => faces.generation,
  subscribeGlyphReady: (cb: () => void) => {
    faces.listeners.add(cb);
    return () => faces.listeners.delete(cb);
  },
}));

const { fontFamilyOptions, useFontFamilyOptions } = await import('./fontOptions');
const { Select } = await import('../Select');

function labels(args?: Parameters<typeof fontFamilyOptions>[0]): unknown[] {
  return fontFamilyOptions(args).map((o) => o.label);
}

beforeEach(() => {
  listAtlasFonts.mockReset();
  listCanvasFonts.mockReset();
  listCanvasFonts.mockReturnValue([]);
  listFontOutlines.mockReset();
  listFontOutlines.mockReturnValue([]);
  resolveFontVariant.mockReset();
  resolveFontVariant.mockReturnValue({ substituted: undefined });
});

describe('fontFamilyOptions', () => {
  it('offers a family registered only as outlines, once, and not one whose bytes failed', () => {
    resolveFontVariant.mockReturnValue({ outlineFace: {} });
    listAtlasFonts.mockReturnValue([]);
    listFontOutlines.mockReturnValue([
      { family: 'Inter', weight: 400, style: 'normal', status: 'ready' },
      { family: 'Inter', weight: 700, style: 'normal', status: 'ready' },
      { family: 'Broken', weight: 400, style: 'normal', status: 'failed' },
    ]);
    expect(labels({ value: 'Inter' })).toEqual(['Inter']);
  });

  it('labels the current family while its registered outline is pending', () => {
    listAtlasFonts.mockReturnValue([]);
    listFontOutlines.mockReturnValue([{ family: 'Inter', weight: 400, style: 'normal', status: 'pending' }]);
    expect(labels({ value: 'Inter' })).toEqual(['Inter — not loaded']);
  });

  it('labels a value the canvas policy paints in its own face by its name alone', () => {
    listAtlasFonts.mockReturnValue([]);
    resolveFontVariant.mockReturnValue({ entry: null, dynamicFace: {}, source: 'canvas' });
    expect(labels({ value: 'Georgia' })).toEqual(['Georgia']);
  });

  it('offers every registered family', () => {
    resolveFontVariant.mockReturnValue({ entry: {} });
    listAtlasFonts.mockReturnValue([
      { family: 'sans-serif', variants: [{ weight: 400, style: 'normal' }] },
      { family: 'serif', variants: [{ weight: 400, style: 'normal' }] },
    ]);
    expect(fontFamilyOptions({ value: 'serif' })).toEqual([
      { value: 'sans-serif', label: 'sans-serif' },
      { value: 'serif', label: 'serif' },
    ]);
  });

  it('keeps an unregistered value and names what is actually rendering', () => {
    listAtlasFonts.mockReturnValue([{ family: 'sans-serif', variants: [] }]);
    resolveFontVariant.mockReturnValue({
      substituted: { requested: 'Inter', resolved: 'sans-serif' },
    });
    expect(fontFamilyOptions({ value: 'Inter' })).toContainEqual({
      value: 'Inter',
      label: 'Inter — not loaded, showing sans-serif',
    });
  });

  it('says only what it knows when nothing was substituted', () => {
    listAtlasFonts.mockReturnValue([{ family: 'sans-serif', variants: [] }]);
    expect(labels({ value: 'Inter' })).toEqual(['sans-serif', 'Inter — not loaded']);
  });

  it('probes the substitution at the variant the text actually renders at', () => {
    listAtlasFonts.mockReturnValue([{ family: 'sans-serif', variants: [] }]);
    fontFamilyOptions({ value: 'Inter', weight: 700, fontStyle: 'italic' });
    expect(resolveFontVariant).toHaveBeenCalledWith('Inter', 700, 'italic');
  });

  it('names the substitute for a listed family with no face for the variant the text renders at', () => {
    listAtlasFonts.mockReturnValue([]);
    listFontOutlines.mockReturnValue([
      { family: 'A', weight: 400, style: 'normal', status: 'ready' },
      { family: 'B', weight: 700, style: 'italic', status: 'ready' },
    ]);
    resolveFontVariant.mockImplementation((family: string) =>
      family === 'A' ? { entry: null, substituted: { requested: 'A', resolved: 'B' } } : { entry: null });
    expect(fontFamilyOptions({ value: 'A', weight: 700, fontStyle: 'italic' })).toEqual([
      { value: 'A', label: 'A — no 700 Bold italic face, showing B' },
      { value: 'B', label: 'B' },
    ]);
  });

  it('offers canvas-served families alongside baked ones', () => {
    resolveFontVariant.mockReturnValue({ dynamicFace: {} });
    listAtlasFonts.mockReturnValue([{ family: 'sans-serif', variants: [] }]);
    listCanvasFonts.mockReturnValue([
      { family: 'Georgia', enrollment: 'explicit' },
      { family: 'Impact', enrollment: 'explicit' },
    ]);
    expect(labels({ value: 'Georgia' })).toEqual(['sans-serif', 'Georgia', 'Impact']);
  });

  it('does not mark a canvas-served family as unloaded', () => {
    resolveFontVariant.mockReturnValue({ dynamicFace: {} });
    // Regression guard: before both tiers were listed, selecting one of these
    // fell through to the unregistered-value path and the menu claimed a
    // family that renders fine was "not loaded".
    listAtlasFonts.mockReturnValue([{ family: 'sans-serif', variants: [] }]);
    listCanvasFonts.mockReturnValue([{ family: 'Georgia', enrollment: 'explicit' }]);
    expect(labels({ value: 'Georgia' })).toEqual(['sans-serif', 'Georgia']);
  });

  it('lists a family once when both tiers report it', () => {
    resolveFontVariant.mockReturnValue({ entry: {} });
    listAtlasFonts.mockReturnValue([{ family: 'Georgia', variants: [] }]);
    listCanvasFonts.mockReturnValue([{ family: 'Georgia', enrollment: 'auto' }]);
    expect(labels({ value: 'Georgia' })).toEqual(['Georgia']);
  });
});

function FamilySelect({ value, onChange }: { value?: string; onChange: (family: string) => void }) {
  const options = useFontFamilyOptions({ value });
  return <Select<string> aria-label="Font" options={options} selectedKey={value ?? null} onSelectionChange={(next) => next !== null && onChange(next)} />;
}

describe('useFontFamilyOptions', () => {
  it('feeds a Select that reports the picked family', () => {
    listAtlasFonts.mockReturnValue([{ family: 'sans-serif', variants: [] }]);
    const onChange = vi.fn();
    render(<FamilySelect onChange={onChange} />);
    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByRole('option', { name: 'sans-serif' }));
    expect(onChange).toHaveBeenCalledWith('sans-serif');
  });

  it('offers a family registered after it rendered', () => {
    listAtlasFonts.mockReturnValue([{ family: 'sans-serif', variants: [] }]);
    render(<FamilySelect value="Inter" onChange={vi.fn()} />);
    listAtlasFonts.mockReturnValue([
      { family: 'sans-serif', variants: [] },
      { family: 'Inter', variants: [] },
    ]);
    resolveFontVariant.mockReturnValue({ entry: {} });
    act(() => {
      faces.generation++;
      for (const cb of faces.listeners) cb();
    });
    fireEvent.click(screen.getByRole('button'));
    expect(screen.getByRole('option', { name: 'Inter' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /not loaded/ })).not.toBeInTheDocument();
  });
});
