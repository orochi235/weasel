import { cleanup, fireEvent, screen } from '@testing-library/react';
import type { AxisChoice, ThemeDefinition } from '@weasel-js/theme';
import { derive, mergeChain } from '@weasel-js/theme/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LayerId } from './theme/model';
import { lookupOf } from './theme/fixtures';
import { TokenLayer } from './TokenLayer';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';

/** One pin, so it draws as a lone color row rather than joining a swatch family. */
const tiny: ThemeDefinition = {
  name: 'tiny',
  extends: 'weasel',
  pins: { 'brand-ink': { value: '#123456', type: 'color' } },
};
const lookup = lookupOf(tiny);

function renderLayer(layer: LayerId, def: ThemeDefinition = tiny, highlight: readonly string[] = [], selection: AxisChoice = { mode: 'dark' }, within = lookup) {
  const onChange = vi.fn();
  renderWithIcons(
    <TokenLayer
      layer={layer}
      draft={def}
      result={derive(def, selection, within)}
      merged={mergeChain(def, within)}
      selection={selection}
      highlight={highlight}
      onChange={onChange}
    />,
  );
  return onChange;
}

const nextDef = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.at(-1)![0] as ThemeDefinition;

describe('<TokenLayer>', () => {
  afterEach(cleanup);

  it('pins a token to what is typed into its field', () => {
    const onChange = renderLayer('pins');
    fireEvent.change(screen.getByRole('textbox', { name: 'brand-ink value' }), { target: { value: '#abcdef' } });
    expect(nextDef(onChange).pins?.['brand-ink']).toEqual({ value: '#abcdef', type: 'color' });
  });

  it('replaces a pin varying by an axis the theme does not declare when its token is edited, rather than throw', () => {
    const pins = { 'panel-border-style': { by: 'flavor', plain: { value: 'dashed', type: 'string' } } };
    const onChange = renderLayer('components', { ...tiny, pins } as ThemeDefinition);
    fireEvent.change(screen.getByRole('textbox', { name: 'panel-border-style value' }), { target: { value: 'dotted' } });
    expect(nextDef(onChange).pins?.['panel-border-style']).toEqual({ value: 'dotted', type: 'string' });
  });

  it('replaces only the branch here that varies by an undeclared axis, keeping the branches other selections reach', () => {
    const light = { value: 'dashed', type: 'string' };
    const pins = { 'panel-border-style': { by: 'mode', light, dark: { by: 'flavor', plain: { value: 'double', type: 'string' } } } };
    const onChange = renderLayer('components', { ...tiny, pins } as ThemeDefinition);
    fireEvent.change(screen.getByRole('textbox', { name: 'panel-border-style value' }), { target: { value: 'dotted' } });
    expect(nextDef(onChange).pins?.['panel-border-style']).toEqual({ by: 'mode', light, dark: { value: 'dotted', type: 'string' } });
  });

  it('drops the pin when a row is reset', () => {
    const onChange = renderLayer('pins');
    fireEvent.click(screen.getByRole('button', { name: 'Reset brand-ink' }));
    expect(nextDef(onChange).pins?.['brand-ink']).toBeUndefined();
  });

  it('drops every pin of a group in one step when the group is reset', () => {
    const size = (value: string) => ({ value, type: 'dimension' });
    const pins = { 'dim-a': size('4px'), 'dim-b': size('8px'), 'dim-c': size('16px') };
    const onChange = renderLayer('pins', { ...tiny, pins } as ThemeDefinition);
    fireEvent.click(screen.getByRole('button', { name: 'Reset dim' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(nextDef(onChange).pins).toBeUndefined();
  });

  it('keeps a pinned alpha when the value beneath it is edited', () => {
    const def = { ...tiny, pins: { hairline: { value: '{fg}', type: 'color', alpha: 0.1 } } } as ThemeDefinition;
    const onChange = renderLayer('pins', def);
    fireEvent.change(screen.getByRole('textbox', { name: 'hairline value' }), { target: { value: '{fg-muted}' } });
    expect(nextDef(onChange).pins?.hairline).toEqual({ value: '{fg-muted}', type: 'color', alpha: 0.1 });
  });

  it('keeps a pin\'s description and scope when its value is edited', () => {
    const pins = { 'brand-ink': { value: '#123456', type: 'color', description: 'ink', scope: ['density'] } };
    const onChange = renderLayer('pins', { ...tiny, pins } as ThemeDefinition);
    fireEvent.change(screen.getByRole('textbox', { name: 'brand-ink value' }), { target: { value: '#abcdef' } });
    expect(nextDef(onChange).pins?.['brand-ink']).toEqual({ value: '#abcdef', type: 'color', description: 'ink', scope: ['density'] });
  });

  it('keeps a number pin a number when it is edited', () => {
    const def = { ...tiny, pins: { 'dim-x': { value: 0.5, type: 'number' } } } as ThemeDefinition;
    const onChange = renderLayer('pins', def);
    const field = screen.getByRole('textbox', { name: 'dim-x value' });
    fireEvent.change(field, { target: { value: '0.6' } });
    fireEvent.blur(field);
    expect(nextDef(onChange).pins?.['dim-x']).toEqual({ value: 0.6, type: 'number' });
  });

  it('writes a font stack back as a list, not as the text of one', () => {
    const def = { ...tiny, pins: { 'font-ui': { value: ['Oswald', 'system-ui'], type: 'fontFamily' } } } as ThemeDefinition;
    const onChange = renderLayer('pins', def);
    const field = screen.getByRole('textbox', { name: 'font-ui value' });
    expect(field).toHaveValue('Oswald, system-ui');
    fireEvent.change(field, { target: { value: "Inter, 'Helvetica Neue', sans-serif" } });
    expect(nextDef(onChange).pins?.['font-ui']).toEqual({
      value: ['Inter', 'Helvetica Neue', 'sans-serif'],
      type: 'fontFamily',
    });
  });

  it('writes an easing back as its four numbers', () => {
    const def = { ...tiny, pins: { ease: { value: [0.33, 1, 0.68, 1], type: 'cubicBezier' } } } as ThemeDefinition;
    const onChange = renderLayer('pins', def);
    const field = screen.getByRole('textbox', { name: 'ease value' });
    expect(field).toHaveValue('cubic-bezier(0.33, 1, 0.68, 1)');
    fireEvent.change(field, { target: { value: 'cubic-bezier(0.1, 0.2, 0.3, 0.4)' } });
    expect(nextDef(onChange).pins?.ease).toEqual({ value: [0.1, 0.2, 0.3, 0.4], type: 'cubicBezier' });
  });

  it('edits a seed in place of a pin', () => {
    const def = { ...tiny, seeds: { brand: '#0b6e8a' } } as ThemeDefinition;
    const onChange = renderLayer('seeds', def);
    fireEvent.change(screen.getByRole('textbox', { name: 'seeds.brand value' }), { target: { value: '#112233' } });
    expect(nextDef(onChange).seeds).toEqual({ brand: '#112233' });
    expect(nextDef(onChange).pins?.['seeds.brand']).toBeUndefined();
  });

  it('writes a numeric seed back as a number, not a string', () => {
    const def = { ...tiny, seeds: { unit: 4 } } as ThemeDefinition;
    const onChange = renderLayer('seeds', def);
    fireEvent.change(screen.getByRole('textbox', { name: 'seeds.unit value' }), { target: { value: '8' } });
    fireEvent.blur(screen.getByRole('textbox', { name: 'seeds.unit value' }));
    expect(nextDef(onChange).seeds).toEqual({ unit: 8 });
  });

  it('edits only the branch of a by-axis pin the row shows', () => {
    const def = {
      ...tiny,
      pins: { 'brand-ink': { by: 'mode', dark: { value: '#111111', type: 'color' }, light: { value: '#eeeeee', type: 'color' } } },
    } as ThemeDefinition;
    const onChange = renderLayer('pins', def);
    const field = screen.getByRole('textbox', { name: 'brand-ink value' });
    expect(field).toHaveValue('#111111');
    fireEvent.change(field, { target: { value: '#222222' } });
    expect(nextDef(onChange).pins?.['brand-ink']).toEqual({
      by: 'mode',
      dark: { value: '#222222', type: 'color' },
      light: { value: '#eeeeee', type: 'color' },
    });
  });

  it('resets only the branch of a by-axis pin the row shows', () => {
    const def = {
      ...tiny,
      pins: { 'brand-ink': { by: 'mode', dark: { value: '#111111', type: 'color' }, light: { value: '#eeeeee', type: 'color' } } },
    } as ThemeDefinition;
    const onChange = renderLayer('pins', def);
    fireEvent.click(screen.getByRole('button', { name: 'Reset brand-ink' }));
    expect(nextDef(onChange).pins?.['brand-ink']).toEqual({ by: 'mode', light: { value: '#eeeeee', type: 'color' } });
  });

  it("offers no reset where a by-axis pin has no branch and the parent's pin shows through", () => {
    const def = { name: 'leaf', extends: 'tiny', pins: { 'brand-ink': { by: 'mode', light: { value: '#eeeeee', type: 'color' } } } } as ThemeDefinition;
    renderLayer('pins', def, [], { mode: 'dark' }, lookupOf(tiny, def));
    expect(screen.queryByRole('button', { name: 'Reset brand-ink' })).toBeNull();
    cleanup();
    renderLayer('pins', def, [], { mode: 'light' }, lookupOf(tiny, def));
    expect(screen.getByRole('button', { name: 'Reset brand-ink' })).toBeInTheDocument();
  });

  it("edits only the shown branch of a pin the draft inherits, leaving the parent's other branch to show", () => {
    const parent = { ...tiny, pins: { 'brand-ink': { by: 'mode', dark: { value: '#111111', type: 'color' }, light: { value: '#eeeeee', type: 'color' } } } } as ThemeDefinition;
    const leaf = { name: 'leaf', extends: 'tiny' } as ThemeDefinition;
    const onChange = renderLayer('pins', leaf, [], { mode: 'dark' }, lookupOf(parent, leaf));
    fireEvent.change(screen.getByRole('textbox', { name: 'brand-ink value' }), { target: { value: '#222222' } });
    expect(nextDef(onChange).pins?.['brand-ink']).toEqual({ by: 'mode', dark: { value: '#222222', type: 'color' } });
  });

  it('edits only the shown branch of a nested mode and density pin the draft inherits', () => {
    const nested = { by: 'mode', dark: { by: 'density', compact: { value: '#111111', type: 'color' }, comfortable: { value: '#121212', type: 'color' } }, light: { value: '#eeeeee', type: 'color' } };
    const parent = { ...tiny, pins: { 'brand-ink': nested } } as unknown as ThemeDefinition;
    const leaf = { name: 'leaf', extends: 'tiny' } as ThemeDefinition;
    const onChange = renderLayer('pins', leaf, [], { mode: 'dark', density: 'compact' }, lookupOf(parent, leaf));
    fireEvent.change(screen.getByRole('textbox', { name: 'brand-ink value' }), { target: { value: '#222222' } });
    expect(nextDef(onChange).pins?.['brand-ink']).toEqual({ by: 'mode', dark: { by: 'density', compact: { value: '#222222', type: 'color' } } });
  });

  it('fills the shown branch of a child pin holding only the other mode, from the parent\'s structure', () => {
    const parent = { ...tiny, pins: { 'brand-ink': { by: 'mode', dark: { value: '#111111', type: 'color' }, light: { value: '#eeeeee', type: 'color' } } } } as ThemeDefinition;
    const leaf = { name: 'leaf', extends: 'tiny', pins: { 'brand-ink': { by: 'mode', light: { value: '#dddddd', type: 'color' } } } } as ThemeDefinition;
    const onChange = renderLayer('pins', leaf, [], { mode: 'dark' }, lookupOf(parent, leaf));
    fireEvent.change(screen.getByRole('textbox', { name: 'brand-ink value' }), { target: { value: '#222222' } });
    expect(nextDef(onChange).pins?.['brand-ink']).toEqual({ by: 'mode', light: { value: '#dddddd', type: 'color' }, dark: { value: '#222222', type: 'color' } });
  });

  it('offers no reset in Components for a pin the parent holds over a generated token', () => {
    const parent = { ...tiny, pins: { 'panel-border-style': { value: 'dashed', type: 'string' } } } as ThemeDefinition;
    const leaf = { name: 'leaf', extends: 'tiny' } as ThemeDefinition;
    renderLayer('components', leaf, [], { mode: 'dark' }, lookupOf(parent, leaf));
    expect(screen.getByRole('textbox', { name: 'panel-border-style value' })).toHaveValue('dashed');
    expect(screen.queryByRole('button', { name: 'Reset panel-border-style' })).toBeNull();
  });

  it('edits only the branch of a by-axis seed the row shows', () => {
    const def = { ...tiny, seeds: { unit: { by: 'mode', dark: 4, light: 6 } } } as ThemeDefinition;
    const onChange = renderLayer('seeds', def);
    const field = screen.getByRole('textbox', { name: 'seeds.unit value' });
    expect(field).toHaveValue('4');
    fireEvent.change(field, { target: { value: '8' } });
    fireEvent.blur(field);
    expect(nextDef(onChange).seeds).toEqual({ unit: { by: 'mode', dark: 8, light: 6 } });
  });

  // jsdom defines no scrollIntoView at all — which is why the component calls it
  // optionally — so this installs one rather than spying on a missing function.
  it('scrolls the token click-to-inspect landed on into view', () => {
    const scrollIntoView = vi.fn();
    const proto = Element.prototype as unknown as { scrollIntoView?: () => void };
    const had = proto.scrollIntoView;
    proto.scrollIntoView = scrollIntoView;
    try {
      renderLayer('pins', tiny, ['brand-ink']);
      expect(scrollIntoView).toHaveBeenCalled();
    } finally {
      proto.scrollIntoView = had;
    }
  });

  it('opens a folded section to reach the token a jump names, again after it is folded again, and not on an edit', () => {
    const scrollIntoView = vi.fn();
    const proto = Element.prototype as unknown as { scrollIntoView?: () => void };
    const had = proto.scrollIntoView;
    proto.scrollIntoView = scrollIntoView;
    try {
      const layer = (highlight: readonly string[], def: ThemeDefinition = tiny) => (
        <TokenLayer layer="pins" draft={def} result={derive(def, { mode: 'dark' }, lookupOf(def))} merged={mergeChain(def, lookupOf(def))} selection={{ mode: 'dark' }} highlight={highlight} onChange={vi.fn()} />
      );
      const none: readonly string[] = [];
      const { rerender } = renderWithIcons(layer(none));
      const fold = () => fireEvent.click(screen.getByRole('button', { name: 'Color' }));
      const row = () => screen.queryByRole('textbox', { name: 'brand-ink value' });
      fold();
      expect(row()).toBeNull();
      const jump = ['brand-ink'];
      rerender(layer(jump));
      expect(row()).toBeInTheDocument();
      expect(scrollIntoView).toHaveBeenCalledTimes(1);
      fold();
      expect(row()).toBeNull();
      // An edit, the jump unchanged, leaves the section folded.
      const edited = { ...tiny, pins: { 'brand-ink': { value: '#654321', type: 'color' } } } as ThemeDefinition;
      rerender(layer(jump, edited));
      rerender(layer(jump, tiny));
      expect(row()).toBeNull();
      rerender(layer(['brand-ink']));
      expect(row()).toBeInTheDocument();
      expect(scrollIntoView).toHaveBeenCalledTimes(2);
    } finally {
      proto.scrollIntoView = had;
    }
  });

  it('looks for a highlighted token whose name holds a quote or a backslash without throwing', () => {
    expect(() => renderLayer('pins', tiny, ['a"b\\c'])).not.toThrow();
  });

  it('says so when a layer holds nothing', () => {
    renderLayer('seeds', tiny);
    expect(screen.getByText(/no seeds/i)).toBeInTheDocument();
  });
});
