import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ThemeDefinition } from '@weasel-js/theme';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { deriveDraft } from '../theme/draft';
import { child, lookupOf, weasel } from '../theme/fixtures';
import { adoptGenerated, setPin } from '../theme/model';
import { RampsLayer, type RampsLayerProps } from './RampsLayer';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

function renderRamps(): RampsLayerProps & { onChange: ReturnType<typeof vi.fn> } {
  const lookup = lookupOf();
  const props = { draft: weasel, derived: deriveDraft(weasel, lookup, {}), lookup, highlight: [], focused: null, onFocus: vi.fn(), onChange: vi.fn() };
  renderWithIcons(<RampsLayer {...props} />);
  return props;
}
const nextDef = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls[0][0] as ThemeDefinition;

describe('<RampsLayer>', () => {
  afterEach(cleanup);

  it('shows the generated gray beneath the pinned one', () => {
    renderRamps();
    const gray = screen.getByRole('region', { name: 'gray ramp' });
    expect(within(gray).getByRole('rowheader', { name: 'Generated' })).toBeInTheDocument();
    expect(within(gray).getAllByText('#1a1c21').length).toBeGreaterThan(0);
  });

  it('unpins a step', async () => {
    const props = renderRamps();
    await userEvent.click(screen.getByRole('button', { name: 'Unpin gray-800' }));
    expect(nextDef(props.onChange).pins).not.toHaveProperty('gray-800');
  });

  it("asks before adopting weasel's generated ramp", async () => {
    const props = renderRamps();
    await userEvent.click(within(screen.getByRole('region', { name: 'gray ramp' })).getByRole('button', { name: 'Adopt generated' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(props.onChange).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Adopt' }));
    expect(Object.keys(nextDef(props.onChange).pins ?? {}).filter((n) => n.startsWith('gray-'))).toEqual([]);
  });

  it('opens the palette constraints in place for a categorical ramp', async () => {
    renderRamps();
    await userEvent.click(within(screen.getByRole('region', { name: 'swatch ramp' })).getByRole('button', { name: 'Edit gates' }));
    expect(screen.getByText('Min contrast')).toBeInTheDocument();
    expect(screen.queryByText('Colors')).toBeNull();
  });

  it('shows a gate that varies by mode as it is written, with no slider to overwrite it', async () => {
    const swatch = weasel.ramps!.swatch as { gates?: object };
    const def = {
      ...weasel,
      ramps: { ...weasel.ramps!, swatch: { ...swatch, gates: { ...swatch.gates, minContrast: { by: 'mode', dark: 3, light: 4.5 } } } },
    } as unknown as ThemeDefinition;
    const lookup = lookupOf(def);
    renderWithIcons(<RampsLayer draft={def} derived={deriveDraft(def, lookup, {})} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={vi.fn()} />);
    await userEvent.click(within(screen.getByRole('region', { name: 'swatch ramp' })).getByRole('button', { name: 'Edit gates' }));
    expect(screen.queryByRole('slider', { name: 'Min contrast' })).toBeNull();
    expect(screen.getByText('{"by":"mode","dark":3,"light":4.5}')).toBeInTheDocument();
    expect(screen.getByRole('slider', { name: 'Min hue gap' })).toBeInTheDocument();
  });

  it("shows and edits the surface a categorical ramp's gates are measured against", async () => {
    const swatch = weasel.ramps!.swatch as { gates?: object };
    const def = { ...weasel, ramps: { ...weasel.ramps!, swatch: { ...swatch, gates: { ...swatch.gates, surface: '#ffffff' } } } } as unknown as ThemeDefinition;
    const lookup = lookupOf(def);
    renderWithIcons(<RampsLayer draft={def} derived={deriveDraft(def, lookup, {})} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={vi.fn()} />);
    await userEvent.click(within(screen.getByRole('region', { name: 'swatch ramp' })).getByRole('button', { name: 'Edit gates' }));
    expect(screen.getByLabelText('Surface', { selector: 'input[type="color"]' })).toHaveValue('#ffffff');
  });

  it('lets a shorthand surface be edited, shown in its #rrggbb form', async () => {
    const swatch = weasel.ramps!.swatch as { gates?: object };
    const def = { ...weasel, ramps: { ...weasel.ramps!, swatch: { ...swatch, gates: { ...swatch.gates, surface: '#fff' } } } } as unknown as ThemeDefinition;
    const lookup = lookupOf(def);
    renderWithIcons(<RampsLayer draft={def} derived={deriveDraft(def, lookup, {})} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={vi.fn()} />);
    await userEvent.click(within(screen.getByRole('region', { name: 'swatch ramp' })).getByRole('button', { name: 'Edit gates' }));
    expect(screen.getByLabelText('Surface', { selector: 'input[type="color"]' })).toHaveValue('#ffffff');
  });

  it('reads its gates from the draft when the draft does not derive', async () => {
    const swatch = weasel.ramps!.swatch as { gates?: object };
    const draft = {
      ...weasel,
      ramps: { ...weasel.ramps!, swatch: { ...swatch, gates: { ...swatch.gates, hueFloor: 0.6 } } },
      pins: { ...weasel.pins, 'brand-ink': '{nowhere}' },
    } as unknown as ThemeDefinition;
    const lookup = lookupOf();
    renderWithIcons(<RampsLayer draft={draft} derived={deriveDraft(weasel, lookup, {})} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={vi.fn()} />);
    await userEvent.click(within(screen.getByRole('region', { name: 'swatch ramp' })).getByRole('button', { name: 'Edit gates' }));
    // The swatch ramp's ten colors space evenly at 36°, so a share of 0.6 is a 21.6° gap.
    expect(screen.getByRole('slider', { name: 'Min hue gap' })).toHaveValue('21.6');
  });

  it("shows a ramp's own issues inside its section, and does not call authored values generated", () => {
    const broken = { ...weasel, ramps: { ...weasel.ramps!, accent: { ...weasel.ramps!.accent, chroma: { lightBias: 0.5 } } } } as unknown as ThemeDefinition;
    const lookup = lookupOf(broken);
    renderWithIcons(<RampsLayer draft={broken} derived={deriveDraft(broken, lookup, {})} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={vi.fn()} />);
    const accent = screen.getByRole('region', { name: 'accent ramp' });
    expect(within(accent).getByText(/ramps\.accent\.chroma\.peak: expected a number/)).toBeInTheDocument();
    expect(within(accent).queryByRole('rowheader', { name: 'Generated' })).toBeNull();
  });

  it("keeps an inherited ramp read-only until it is made the theme's own", async () => {
    const lookup = lookupOf(child);
    const onChange = vi.fn();
    renderWithIcons(<RampsLayer draft={child} derived={deriveDraft(child, lookup, {})} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={onChange} />);
    const gray = screen.getByRole('region', { name: 'gray ramp' });
    expect(within(gray).queryAllByRole('slider')).toEqual([]);
    expect(within(gray).getByText(/pins it inherits on them stop applying/)).toBeInTheDocument();
    await userEvent.click(within(gray).getByRole('button', { name: "Make gray this theme's own" }));
    expect(nextDef(onChange).ramps?.gray).toBeDefined();
  });

  it('keeps the generated row for a pinned step beside a step authored with nothing generated', () => {
    const lookup = lookupOf();
    const derived = deriveDraft(weasel, lookup, {});
    // gray-50 as a pin standing alone, where the ramp generated nothing; gray-800 stays pinned over its generated color.
    const provenance = { ...derived.primary.result.provenance, 'gray-50': { layer: 'pins', entry: 'gray-50', rule: 'value', pinned: false } } as const;
    const primary = { ...derived.primary, result: { ...derived.primary.result, provenance } };
    renderWithIcons(<RampsLayer draft={weasel} derived={{ ...derived, primary }} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={vi.fn()} />);
    const gray = within(screen.getByRole('region', { name: 'gray ramp' }));
    expect(gray.getByRole('rowheader', { name: 'Generated' })).toBeInTheDocument();
    expect(gray.getAllByText('#1a1c21').length).toBeGreaterThan(0);
  });

  it('keeps Compare in preview on a focused ramp with no pins left', () => {
    const lookup = lookupOf();
    const adopted = adoptGenerated(weasel, lookup, 'gray');
    renderWithIcons(<RampsLayer draft={adopted} derived={deriveDraft(adopted, lookup, {})} lookup={lookup} highlight={[]} focused="gray" onFocus={vi.fn()} onChange={vi.fn()} />);
    const button = within(screen.getByRole('region', { name: 'gray ramp' })).getByRole('button', { name: 'Compare in preview' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
  });

  it('offers Compare and Adopt for a pin the draft holds only in the other mode', () => {
    // weasel's default mode is dark; the draft pins gray-800 in light alone.
    const draft = setPin(adoptGenerated(weasel, lookupOf(), 'gray'), 'gray-800', { by: 'mode', light: { value: '#123456', type: 'color' } } as never);
    renderWithIcons(<RampsLayer draft={draft} derived={deriveDraft(draft, lookupOf(draft), {})} lookup={lookupOf(draft)} highlight={[]} focused={null} onFocus={vi.fn()} onChange={vi.fn()} />);
    const gray = within(screen.getByRole('region', { name: 'gray ramp' }));
    expect(gray.getByRole('button', { name: 'Compare in preview' })).toBeInTheDocument();
    expect(gray.getByRole('button', { name: 'Adopt generated' })).toBeEnabled();
  });

  it('offers no Compare in preview on a ramp whose pins are all inherited, which Generated would keep', () => {
    const lookup = lookupOf(child);
    renderWithIcons(<RampsLayer draft={child} derived={deriveDraft(child, lookup, {})} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={vi.fn()} />);
    const gray = within(screen.getByRole('region', { name: 'gray ramp' }));
    expect(gray.getAllByRole('button', { name: /^Unpin gray-/ }).length).toBeGreaterThan(0);
    expect(gray.queryByRole('button', { name: 'Compare in preview' })).toBeNull();
  });

  it('keeps Hue and Chroma peak for a ramp whose only anchor is white', () => {
    const tint = { kind: 'lightness', steps: ['a', 'b'], lightness: [0.9, 0.3], hue: 200, chroma: { peak: 0.05 }, anchor: { a: '#ffffff' } };
    const draft = { ...weasel, ramps: { ...weasel.ramps!, tint } } as unknown as ThemeDefinition;
    const lookup = lookupOf(draft);
    renderWithIcons(<RampsLayer draft={draft} derived={deriveDraft(draft, lookup, {})} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={vi.fn()} />);
    const ramp = within(screen.getByRole('region', { name: 'tint ramp' }));
    expect(ramp.getByRole('slider', { name: 'Hue' })).toBeInTheDocument();
    expect(ramp.getByRole('slider', { name: 'Chroma peak' })).toBeInTheDocument();
    expect(ramp.queryByText(/come from the anchor/)).toBeNull();
  });

  describe('pins held per branch', () => {
    // gray-800 is weasel's own flat pin; these give it branches.
    const color = (value: string) => ({ value, type: 'color' });
    const withPin = (pin: unknown, def: ThemeDefinition = weasel) => setPin(adoptGenerated(def, lookupOf(), 'gray'), 'gray-800', pin as never);
    const render = (draft: ThemeDefinition, lookup = lookupOf(draft)) => {
      const onChange = vi.fn();
      renderWithIcons(<RampsLayer draft={draft} derived={deriveDraft(draft, lookup, {})} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={onChange} />);
      return onChange;
    };

    it('unpins only the branch shown, keeping the other mode', async () => {
      const onChange = render(withPin({ by: 'mode', dark: color('#111111'), light: color('#eeeeee') }));
      await userEvent.click(screen.getByRole('button', { name: 'Unpin gray-800' }));
      expect(nextDef(onChange).pins?.['gray-800']).toEqual({ by: 'mode', light: color('#eeeeee') });
    });

    it('pins the shown mode without replacing the branch the draft holds in the other', async () => {
      const ref = { value: '{gray-900}', type: 'color', description: 'kept' };
      const onChange = render(withPin({ by: 'mode', light: ref }));
      await userEvent.click(screen.getByRole('button', { name: 'Pin gray-800' }));
      const pin = nextDef(onChange).pins?.['gray-800'] as Record<string, unknown>;
      expect(pin.by).toBe('mode');
      expect(pin.light).toEqual(ref);
      expect(pin.dark).toEqual({ value: expect.stringMatching(/^#[0-9a-f]{6}$/), type: 'color' });
    });

    it("leaves Unpin disabled where the shown pin is the parent's, though the child holds the other branch", () => {
      const parent = withPin({ by: 'mode', dark: color('#111111') });
      const kid = { name: 'kid', extends: 'weasel', pins: { 'gray-800': { by: 'mode', light: color('#eeeeee') } } } as unknown as ThemeDefinition;
      render(kid, lookupOf(parent, kid));
      expect(screen.getByRole('button', { name: 'Unpin gray-800' })).toBeDisabled();
    });
  });

  it('pins a step only in the modes the ramp generates it', async () => {
    // weasel's default is dark, where tint has step c; light has only a and b.
    const tint = { kind: 'lightness', steps: { by: 'mode', dark: ['a', 'b', 'c'], light: ['a', 'b'] }, lightness: [0.3, 0.6], hue: 200, chroma: { peak: 0.05 } };
    const draft = { ...weasel, ramps: { ...weasel.ramps!, tint } } as unknown as ThemeDefinition;
    const lookup = lookupOf(draft);
    const derived = deriveDraft(draft, lookup, {});
    const onChange = vi.fn();
    renderWithIcons(<RampsLayer draft={draft} derived={derived} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Pin tint-c' }));
    const hex = derived.views.find((v) => v.mode === 'dark')!.result.tokens['tint-c'].value;
    expect(nextDef(onChange).pins?.['tint-c']).toEqual({ by: 'mode', dark: { value: hex, type: 'color' } });
    // That pin raises no issue in light, where neither the step nor the pin exists.
    const pinned = deriveDraft(nextDef(onChange), lookupOf(nextDef(onChange)), {});
    expect(pinned.views.flatMap((v) => v.result.issues)).toEqual(derived.views.flatMap((v) => v.result.issues));
  });

  it('pins each density its own color', async () => {
    // Three steps: a two-step ramp's ends carry no chroma, so their hue would not show.
    const tint = { kind: 'lightness', steps: ['a', 'b', 'c'], lightness: [0.3, 0.6], hue: { by: 'density', compact: 30, comfortable: 200, roomy: 200 }, chroma: { peak: 0.08 } };
    const draft = { ...weasel, ramps: { ...weasel.ramps!, tint } } as unknown as ThemeDefinition;
    const lookup = lookupOf(draft);
    const onChange = vi.fn();
    renderWithIcons(<RampsLayer draft={draft} derived={deriveDraft(draft, lookup, { density: 'compact' })} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Pin tint-b' }));
    const pin = nextDef(onChange).pins?.['tint-b'] as Record<string, Record<string, unknown>>;
    expect(pin.by).toBe('density');
    expect(pin.compact).not.toEqual(pin.comfortable);
    expect(pin.comfortable).toEqual(pin.roomy);
  });

  it("pins each mode's own color", async () => {
    const tint = { kind: 'lightness', steps: ['a', 'b'], lightness: { by: 'mode', dark: [0.3, 0.5], light: [0.8, 0.6] }, hue: 200, chroma: { peak: 0.05 } };
    const draft = { ...weasel, ramps: { ...weasel.ramps!, tint } } as unknown as ThemeDefinition;
    const lookup = lookupOf(draft);
    const derived = deriveDraft(draft, lookup, {});
    const onChange = vi.fn();
    renderWithIcons(<RampsLayer draft={draft} derived={derived} lookup={lookup} highlight={[]} focused={null} onFocus={vi.fn()} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Pin tint-a' }));
    const hexIn = (mode: string) => derived.views.find((v) => v.mode === mode)!.result.tokens['tint-a'].value;
    expect(hexIn('dark')).not.toBe(hexIn('light'));
    expect(nextDef(onChange).pins?.['tint-a']).toEqual({
      by: 'mode',
      dark: { value: hexIn('dark'), type: 'color' },
      light: { value: hexIn('light'), type: 'color' },
    });
  });
});
