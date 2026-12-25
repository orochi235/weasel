import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TextScriptDemo } from '../TextScriptDemo';

/** What `scriptMetricsFor` answers: `null` for the kit's own preset, as before a face's metrics load. */
const fontPreset = vi.hoisted(() => ({ super: null as { size: number; shift: number } | null }));

vi.mock('@weasel-js/text', async (importOriginal) => {
  const real = await importOriginal<typeof import('@weasel-js/text')>();
  return {
    ...real,
    scriptMetricsFor: () => (fontPreset.super ? { ...real.SCRIPT_METRICS, super: fontPreset.super } : real.SCRIPT_METRICS),
  };
});

describe('TextScriptDemo', () => {
  afterEach(() => { fontPreset.super = null; });

  const hint = () => screen.getByText(/script: 'super'/).closest('p')!.textContent;

  it("names the kit's default as the preset's source before the face states its own", () => {
    render(<TextScriptDemo />);
    expect(hint()).toContain("the kit's default");
    expect(hint()).not.toContain('OS/2');
  });

  it("credits the font's OS/2 table once the face states its metrics", () => {
    fontPreset.super = { size: 0.65, shift: 0.35 };
    render(<TextScriptDemo />);
    expect(hint()).toContain('65.0% size');
    expect(hint()).toContain('OS/2');
    expect(hint()).not.toContain("the kit's default");
  });
});
