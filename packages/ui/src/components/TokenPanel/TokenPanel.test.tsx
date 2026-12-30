import { act, fireEvent, screen, within } from '@testing-library/react';
import { renderWithIcons } from '../../testing/withIcons';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { toHex } from './color';
import { resetTokens } from './items';
import { TokenPanel } from './TokenPanel';
import type { TokenEntry, TokenScale } from './tokenTypes';

vi.mock('./color', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./color')>();
  return { ...actual, toHex: vi.fn(actual.toHex) };
});

vi.mock('./items', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./items')>();
  return { ...actual, resetTokens: vi.fn(actual.resetTokens) };
});

const tokens: TokenEntry[] = [
  { name: '--wzl-gray-50', type: 'color', group: 'gray', value: '#f5f5f6' },
  { name: '--wzl-gray-100', type: 'color', group: 'gray', value: '#e6e7e9' },
  { name: '--wzl-gray-200', type: 'color', group: 'gray', value: '#c9cbcf' },
  { name: '--wzl-focus-ring', type: 'color', group: 'focus', value: '#5841b8' },
  { name: '--wzl-space-sm', type: 'dimension', group: 'space', value: '8px' },
  { name: '--wzl-font-size', type: 'dimension', group: 'font', value: '13px' },
  { name: '--wzl-z-modal', type: 'number', group: 'z', value: '300' },
  { name: '--wzl-motion-fast', type: 'duration', group: 'motion', value: '120ms' },
  { name: '--wzl-ease-out-cubic', type: 'cubicBezier', group: 'ease', value: 'cubic-bezier(0.33, 1, 0.68, 1)' },
  { name: '--wzl-font-ui', type: 'fontFamily', group: 'font', value: 'Oswald, sans-serif' },
  { name: '--wzl-font-weight-bold', type: 'fontWeight', group: 'font', value: '400' },
  { name: '--gap', type: 'string', group: 'gap', value: 'auto' },
];

const NO_CHANGE = { name: '', value: null };

const section = (name: string) => within(screen.getByRole('region', { name }));

describe('TokenPanel', () => {
  it('sorts tokens into sections by category, each of which collapses', () => {
    renderWithIcons(<TokenPanel tokens={tokens} onChange={() => {}} />);
    expect(section('Color').getByRole('group', { name: '--wzl-focus-ring' })).toBeInTheDocument();
    expect(section('Type').getByRole('group', { name: '--wzl-font-size' })).toBeInTheDocument();
    expect(section('Type').getByRole('group', { name: '--wzl-font-ui' })).toBeInTheDocument();
    expect(section('Size').getByRole('group', { name: '--wzl-space-sm' })).toBeInTheDocument();
    expect(section('Motion').getByRole('group', { name: '--wzl-ease-out-cubic' })).toBeInTheDocument();
    expect(section('Depth').getByRole('group', { name: '--wzl-z-modal' })).toBeInTheDocument();
    expect(section('Other').getByRole('group', { name: '--gap' })).toBeInTheDocument();

    const toggle = screen.getByRole('button', { name: 'Size' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('group', { name: '--wzl-space-sm' })).toBeNull();
  });

  it('reports a collapse to a consumer that holds the state', () => {
    const onCollapsedChange = vi.fn();
    renderWithIcons(
      <TokenPanel tokens={tokens} onChange={() => {}} collapsed={{ motion: true }} onCollapsedChange={onCollapsedChange} />,
    );
    expect(screen.queryByRole('group', { name: '--wzl-motion-fast' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Motion' }));
    expect(onCollapsedChange).toHaveBeenCalledWith('motion', false);
  });

  it('draws a color family of three or more as one row of swatches, and edits the one picked', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenPanel tokens={tokens} onChange={onChange} />);
    const family = within(screen.getByRole('group', { name: 'gray' }));
    expect(family.getAllByRole('button')).toHaveLength(3);
    expect(screen.queryByRole('textbox', { name: '--wzl-gray-100 value' })).toBeNull();

    fireEvent.click(family.getByRole('button', { name: '--wzl-gray-100' }));
    expect(family.getByRole('button', { name: '--wzl-gray-100' })).toHaveAttribute('aria-pressed', 'true');
    const field = screen.getByRole('textbox', { name: '--wzl-gray-100 value' });
    expect(field).toHaveValue('#e6e7e9');
    fireEvent.change(field, { target: { value: '#000000' } });
    expect(onChange).toHaveBeenCalledWith([{ name: '--wzl-gray-100', value: '#000000' }]);
  });

  it('keeps a family’s picked swatch and its editor through a fold of its section', () => {
    renderWithIcons(<TokenPanel tokens={tokens} onChange={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: '--wzl-gray-100' }));
    fireEvent.click(screen.getByRole('button', { name: 'Color' }));
    fireEvent.click(screen.getByRole('button', { name: 'Color' }));
    expect(screen.getByRole('button', { name: '--wzl-gray-100' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('textbox', { name: '--wzl-gray-100 value' })).toHaveValue('#e6e7e9');
  });

  it('forgets a picked swatch once its family is gone, and keeps the picks of families still drawn', () => {
    const family = (group: string) => ['1', '2', '3'].map((step): TokenEntry => ({ name: `--${group}-${step}`, type: 'color', group, value: '#123456' }));
    const { rerender } = renderWithIcons(<TokenPanel tokens={[...family('accent'), ...family('p')]} onChange={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: '--accent-1' }));
    fireEvent.click(screen.getByRole('button', { name: '--p-1' }));
    rerender(<TokenPanel tokens={[...family('accent'), ...family('q')]} onChange={() => {}} />);
    rerender(<TokenPanel tokens={[...family('accent'), ...family('p')]} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: '--p-1' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: '--accent-1' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('draws a size scale of three or more as one slider, a thumb per step labeled by what its name adds', () => {
    const onChange = vi.fn();
    const scale: TokenEntry[] = [
      { name: '--wzl-radius-sm', type: 'dimension', group: 'radius', value: '3px' },
      { name: '--wzl-radius-md', type: 'dimension', group: 'radius', value: '5px', overridden: true },
      { name: '--wzl-radius-lg', type: 'dimension', group: 'radius', value: '14px' },
      { name: '--wzl-radius', type: 'dimension', group: 'radius', value: '4px' },
    ];
    renderWithIcons(<TokenPanel tokens={scale} onChange={onChange} />);
    const group = screen.getByRole('group', { name: 'radius' });
    const family = within(group);
    expect(group).toContainElement(screen.getByRole('group', { name: '--wzl-radius-sm' }));
    expect(family.getAllByRole('slider')).toHaveLength(4);
    expect(family.getAllByText('sm')).toHaveLength(2);
    expect(family.getAllByText('lg')).toHaveLength(2);
    // The name on the rail, then the step under its thumb and over its field.
    expect(family.getAllByText('radius')).toHaveLength(3);
    expect(family.getAllByText('px')).toHaveLength(1);

    const md = family.getByRole('slider', { name: '--wzl-radius-md' });
    expect(md).toHaveAttribute('aria-valuetext', '5px');
    fireEvent.keyDown(md, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith([{ name: '--wzl-radius-md', value: '6px' }]);
    fireEvent.keyDown(md, { key: 'ArrowLeft' });
    expect(onChange).toHaveBeenCalledWith([{ name: '--wzl-radius-md', value: '4px' }]);

    fireEvent.click(family.getByRole('button', { name: 'Reset radius' }));
    expect(onChange).toHaveBeenCalledWith([{ name: '--wzl-radius-md', value: null }]);
    expect(onChange).not.toHaveBeenCalledWith([{ name: '--wzl-radius-sm', value: null }]);
  });

  it('reads the amount under the pointer through a drag out and back, with no step of its own added', () => {
    const start: TokenEntry[] = [
      { name: '--s-sm', type: 'dimension', group: 's', value: '8px' },
      { name: '--s-md', type: 'dimension', group: 's', value: '16px' },
      { name: '--s-lg', type: 'dimension', group: 's', value: '32px' },
    ];
    function Held() {
      const [held, setHeld] = useState(start);
      return (
        <TokenPanel
          tokens={held}
          onChange={([{ name, value } = NO_CHANGE]) => setHeld((was) => was.map((t, j) => (t.name !== name ? t : value === null ? start[j]! : { ...t, value })))}
        />
      );
    }
    renderWithIcons(<Held />);
    const md = () => within(screen.getByRole('group', { name: 's' })).getByRole('slider', { name: '--s-md' });
    const rail = md().parentElement!;
    rail.getBoundingClientRect = () =>
      ({ x: 0, y: 0, left: 0, top: 0, width: 1000, height: 24, right: 1000, bottom: 24, toJSON: () => ({}) }) as DOMRect;
    // The track is logarithmic, from 5 to 48.
    const [lo, hi] = [Math.log2(5), Math.log2(48)];
    const at = (amount: number) => ({ clientX: ((Math.log2(amount) - lo) / (hi - lo)) * 1000, clientY: 12, pointerId: 1 });

    fireEvent.pointerDown(md(), { ...at(16), button: 0 });
    fireEvent.pointerMove(document, at(20));
    expect(md()).toHaveAttribute('aria-valuetext', '20px');
    fireEvent.pointerMove(document, at(16.3));
    expect(md()).toHaveAttribute('aria-valuetext', '16px');
    fireEvent.pointerMove(document, at(18));
    fireEvent.pointerMove(document, at(16));
    expect(md()).toHaveAttribute('aria-valuetext', '16px');
    fireEvent.pointerUp(document, at(16));
  });

  it('steps a scale of whole amounts finer than a whole unit', () => {
    const rems: TokenEntry[] = ['1', '2', '4'].map((n) => ({ name: `--r-${n}`, type: 'dimension', group: 'r', value: `${n}rem` }));
    const onChange = vi.fn();
    renderWithIcons(<TokenPanel tokens={rems} onChange={onChange} />);
    const first = within(screen.getByRole('group', { name: 'r' })).getByRole('slider', { name: '--r-1' });
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    fireEvent.keyDown(first, { key: 'ArrowLeft' });
    expect(onChange.mock.calls).toEqual([[[{ name: '--r-1', value: '1.1rem' }]], [[{ name: '--r-1', value: '0.9rem' }]]]);
  });

  it('puts back each step and the rule a drag wrote when Escape cancels it', () => {
    const steps: TokenEntry[] = [
      { name: '--s-sm', type: 'dimension', group: 's', value: '8px' },
      { name: '--s-md', type: 'dimension', group: 's', value: '16px' },
      { name: '--s-lg', type: 'dimension', group: 's', value: '32px', overridden: true },
    ];
    const byFactors: TokenScale = { tokens: ['--s-sm', '--s-md'], base: 16, rule: { kind: 'factors', factors: [0.5, 1] } };
    const [onInput, onScaleInput, onChange, onScaleChange] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
    renderWithIcons(
      <TokenPanel tokens={steps} scales={{ s: byFactors }} onInput={onInput} onScaleInput={onScaleInput} onChange={onChange} onScaleChange={onScaleChange} />,
    );
    const slider = (name: string) => within(screen.getByRole('group', { name: 's' })).getByRole('slider', { name });
    const rail = slider('--s-md').parentElement!;
    rail.getBoundingClientRect = () =>
      ({ x: 0, y: 0, left: 0, top: 0, width: 1000, height: 24, right: 1000, bottom: 24, toJSON: () => ({}) }) as DOMRect;
    const [lo, hi] = [Math.log2(5), Math.log2(48)];
    const at = (amount: number) => ({ clientX: ((Math.log2(amount) - lo) / (hi - lo)) * 1000, clientY: 12, pointerId: 1 });
    const cancelDrag = (name: string, from: number, to: number) => {
      fireEvent.pointerDown(slider(name), { ...at(from), button: 0 });
      fireEvent.pointerMove(document, at(to));
      fireEvent.keyDown(slider(name), { key: 'Escape' });
      fireEvent.pointerUp(document, at(to));
    };

    cancelDrag('--s-md', 16, 20);
    expect(onScaleInput.mock.calls.at(-1)).toEqual(['s', byFactors, [{ name: '--s-sm', value: null }, { name: '--s-md', value: null }]]);
    expect(onInput).not.toHaveBeenCalled();
    cancelDrag('--s-lg', 32, 40);
    expect(onInput.mock.calls.at(-1)).toEqual([[{ name: '--s-lg', value: '32px' }]]);
    expect(onChange).not.toHaveBeenCalled();
    expect(onScaleChange).not.toHaveBeenCalled();
  });

  describe('a generated scale', () => {
    const fonts: TokenEntry[] = [
      { name: '--f-sm', type: 'dimension', group: 'f', value: '10px' },
      { name: '--f-md', type: 'dimension', group: 'f', value: '12px' },
      { name: '--f-lg', type: 'dimension', group: 'f', value: '18px' },
    ];
    const byFactors: TokenScale = {
      tokens: ['--f-sm', '--f-md', '--f-lg'],
      base: 10,
      rule: { kind: 'factors', factors: [1, 1.2, 1.8] },
    };
    const edit = (field: HTMLElement, value: string) =>
      act(() => {
        fireEvent.change(field, { target: { value } });
        fireEvent.blur(field);
      });

    it('edits its base, and moves a step by its multiplier', () => {
      const onScaleChange = vi.fn();
      const onChange = vi.fn();
      renderWithIcons(<TokenPanel tokens={fonts} onChange={onChange} scales={{ f: byFactors }} onScaleChange={onScaleChange} />);
      const family = within(screen.getByRole('group', { name: 'f' }));
      edit(family.getByRole('textbox', { name: 'f base' }), '14');
      expect(onScaleChange).toHaveBeenLastCalledWith('f', { ...byFactors, base: 14 });
      fireEvent.keyDown(family.getByRole('slider', { name: '--f-lg' }), { key: 'ArrowRight' });
      expect(onScaleChange).toHaveBeenLastCalledWith('f', {
        ...byFactors,
        rule: { kind: 'factors', factors: [1, 1.2, 1.9] },
      });
      expect(onChange).not.toHaveBeenCalled();
    });

    it('writes only the step that moved, though the others hold more places than it rounds to', () => {
      const fine: TokenEntry[] = [
        { name: '--g-sm', type: 'dimension', group: 'g', value: '0.03125rem' },
        { name: '--g-md', type: 'dimension', group: 'g', value: '0.0625rem' },
        { name: '--g-lg', type: 'dimension', group: 'g', value: '0.125rem' },
      ];
      const onChange = vi.fn();
      const { unmount } = renderWithIcons(<TokenPanel tokens={fine} onChange={onChange} />);
      fireEvent.keyDown(within(screen.getByRole('group', { name: 'g' })).getByRole('slider', { name: '--g-lg' }), { key: 'ArrowRight' });
      expect(onChange.mock.calls).toEqual([[[{ name: '--g-lg', value: '0.1251rem' }]]]);
      unmount();

      const onScaleChange = vi.fn();
      const scale: TokenScale = { tokens: fine.map((t) => t.name), base: 1, rule: { kind: 'factors', factors: [0.03125, 0.0625, 0.125] } };
      renderWithIcons(<TokenPanel tokens={fine} onChange={onChange} scales={{ g: scale }} onScaleChange={onScaleChange} />);
      fireEvent.keyDown(within(screen.getByRole('group', { name: 'g' })).getByRole('slider', { name: '--g-lg' }), { key: 'ArrowRight' });
      expect(onScaleChange.mock.calls).toEqual([['g', { ...scale, rule: { kind: 'factors', factors: [0.03125, 0.0625, 0.1251] } }]]);
    });

    it('refits to the steps as they stand when its rule changes', () => {
      const onScaleChange = vi.fn();
      renderWithIcons(<TokenPanel tokens={fonts} onChange={() => {}} scales={{ f: byFactors }} onScaleChange={onScaleChange} />);
      const family = within(screen.getByRole('group', { name: 'f' }));
      fireEvent.click(family.getByRole('radio', { name: 'step' }));
      expect(onScaleChange).toHaveBeenLastCalledWith('f', { ...byFactors, base: 10, rule: { kind: 'step', step: 4 } });
      fireEvent.click(family.getByRole('radio', { name: 'ratio' }));
      expect(onScaleChange).toHaveBeenLastCalledWith('f', { ...byFactors, base: 10, rule: { kind: 'ratio', ratio: Number(Math.sqrt(1.8).toPrecision(12)) } });
    });

    it('sets a step to the value typed in its field, leaving the factors alone', () => {
      const onScaleChange = vi.fn();
      const onChange = vi.fn();
      renderWithIcons(<TokenPanel tokens={fonts} onChange={onChange} scales={{ f: byFactors }} onScaleChange={onScaleChange} />);
      const field = within(screen.getByRole('group', { name: 'f' })).getByRole('textbox', { name: '--f-md value' });
      expect(field).toHaveValue('12');
      edit(field, '13.5');
      expect(onChange).toHaveBeenCalledWith([{ name: '--f-md', value: '13.5px' }]);
      expect(onScaleChange).not.toHaveBeenCalled();
    });

    it('commits a typed step on Enter, and draws a step of a one-step scale as a field too', () => {
      const onChange = vi.fn();
      const one = fonts.slice(1, 2);
      renderWithIcons(<TokenPanel tokens={one} onChange={onChange} scales={{ f: byFactors }} onScaleChange={() => {}} />);
      const family = within(screen.getByRole('group', { name: 'f' }));
      expect(family.getByRole('textbox', { name: 'f base' })).toBeInTheDocument();
      const field = family.getByRole('textbox', { name: '--f-md value' });
      field.focus();
      fireEvent.change(field, { target: { value: '11' } });
      fireEvent.keyDown(field, { key: 'Enter' });
      expect(onChange).toHaveBeenCalledWith([{ name: '--f-md', value: '11px' }]);
    });

    it('resets an overridden step alone from beside its field', () => {
      const onChange = vi.fn();
      const edited = fonts.map((t) => (t.name === '--f-lg' ? { ...t, value: '20px', overridden: true } : t));
      renderWithIcons(<TokenPanel tokens={edited} onChange={onChange} scales={{ f: byFactors }} onScaleChange={() => {}} />);
      const family = within(screen.getByRole('group', { name: 'f' }));
      expect(family.queryByRole('button', { name: 'Reset --f-md' })).toBeNull();
      fireEvent.click(within(family.getByRole('group', { name: '--f-lg' })).getByRole('button', { name: 'Reset --f-lg' }));
      expect(onChange.mock.calls).toEqual([[[{ name: '--f-lg', value: null }]]]);
    });

    it('overrides a dragged step that no factor can reach', () => {
      for (const generator of [{ ...byFactors, base: 0 }, { ...byFactors, base: -12 }, { ...byFactors, rule: { kind: 'factors' as const, factors: [1, 1.2] } }]) {
        const onScaleChange = vi.fn();
        const onChange = vi.fn();
        const { unmount } = renderWithIcons(
          <TokenPanel tokens={fonts} onChange={onChange} scales={{ f: generator }} onScaleChange={onScaleChange} />,
        );
        fireEvent.keyDown(within(screen.getByRole('group', { name: 'f' })).getByRole('slider', { name: '--f-lg' }), { key: 'ArrowRight' });
        expect(onScaleChange).not.toHaveBeenCalled();
        expect(onChange).toHaveBeenCalledWith([{ name: '--f-lg', value: '19px' }]);
        unmount();
      }
    });

    it('overrides a dragged step of a scale whose steps do not stand where its rule puts them', () => {
      const tiny: TokenEntry[] = [
        { name: '--t-sm', type: 'dimension', group: 't', value: '0.01px' },
        { name: '--t-md', type: 'dimension', group: 't', value: '0.02px' },
        { name: '--t-lg', type: 'dimension', group: 't', value: '0.04px' },
      ];
      const scale: TokenScale = { tokens: tiny.map((t) => t.name), base: 1000, rule: { kind: 'factors', factors: [0.0001, 0.0001, 0.0001] } };
      const onScaleChange = vi.fn();
      const onChange = vi.fn();
      renderWithIcons(<TokenPanel tokens={tiny} onChange={onChange} scales={{ t: scale }} onScaleChange={onScaleChange} />);
      fireEvent.keyDown(within(screen.getByRole('group', { name: 't' })).getByRole('slider', { name: '--t-sm' }), { key: 'ArrowRight' });
      expect(onScaleChange).not.toHaveBeenCalled();
      expect(onChange).toHaveBeenCalledWith([{ name: '--t-sm', value: '0.011px' }]);
    });

    it('refits factors from the first step when the base is not positive', () => {
      const onScaleChange = vi.fn();
      const byStep: TokenScale = { ...byFactors, base: -1, rule: { kind: 'step', step: 4 } };
      renderWithIcons(<TokenPanel tokens={fonts} onChange={() => {}} scales={{ f: byStep }} onScaleChange={onScaleChange} />);
      fireEvent.click(within(screen.getByRole('group', { name: 'f' })).getByRole('radio', { name: 'factors' }));
      expect(onScaleChange).toHaveBeenLastCalledWith('f', { ...byStep, base: 10, rule: { kind: 'factors', factors: [1, 1.2, 1.8] } });
    });

    it('draws no controls for a group it is not told how to generate', () => {
      renderWithIcons(<TokenPanel tokens={fonts} onChange={() => {}} />);
      expect(screen.queryByRole('textbox', { name: 'f base' })).toBeNull();
      expect(screen.queryByRole('radio', { name: 'step' })).toBeNull();
    });
  });

  it('fits the track to the steps again after they move outside a drag, with room past each end', () => {
    const steps = (amounts: number[]): TokenEntry[] =>
      amounts.map((n, i) => ({ name: `--s-${i}`, type: 'dimension', group: 's', value: `${n}px` }));
    const { rerender } = renderWithIcons(<TokenPanel tokens={steps([8, 16, 64])} onChange={() => {}} />);
    const ends = () => {
      const all = within(screen.getByRole('group', { name: 's' })).getAllByRole('slider');
      return [Number(all[0]!.getAttribute('aria-valuemin')), Number(all.at(-1)!.getAttribute('aria-valuemax'))];
    };
    rerender(<TokenPanel tokens={steps([1, 2, 8])} onChange={() => {}} />);
    expect(ends()).toEqual([Math.log2(0.6), Math.log2(12)]);
    rerender(<TokenPanel tokens={steps([400, 800, 1600])} onChange={() => {}} />);
    expect(ends()).toEqual([Math.log2(266), Math.log2(2400)]);
  });

  it('holds the track still under a drag while the steps it writes come back', () => {
    const start: TokenEntry[] = [
      { name: '--s-sm', type: 'dimension', group: 's', value: '8px' },
      { name: '--s-md', type: 'dimension', group: 's', value: '16px' },
      { name: '--s-lg', type: 'dimension', group: 's', value: '32px' },
    ];
    function Held() {
      const [held, setHeld] = useState(start);
      return (
        <TokenPanel
          tokens={held}
          onChange={([{ name, value } = NO_CHANGE]) => setHeld((was) => was.map((t) => (t.name === name && value !== null ? { ...t, value } : t)))}
        />
      );
    }
    renderWithIcons(<Held />);
    const slider = (name: string) => within(screen.getByRole('group', { name: 's' })).getByRole('slider', { name });
    const rail = slider('--s-lg').parentElement!;
    rail.getBoundingClientRect = () =>
      ({ x: 0, y: 0, left: 0, top: 0, width: 1000, height: 24, right: 1000, bottom: 24, toJSON: () => ({}) }) as DOMRect;
    const [lo, hi] = [Math.log2(5), Math.log2(48)];
    const at = (amount: number) => ({ clientX: ((Math.log2(amount) - lo) / (hi - lo)) * 1000, clientY: 12, pointerId: 1 });

    fireEvent.pointerDown(slider('--s-lg'), { ...at(32), button: 0 });
    fireEvent.pointerMove(document, at(24));
    expect(slider('--s-lg')).toHaveAttribute('aria-valuemax', String(hi));
    fireEvent.pointerUp(document, at(24));
    expect(slider('--s-lg')).toHaveAttribute('aria-valuemax', String(Math.log2(36)));
  });

  it('draws a group named in scales as a scale, with its base and rule, however few steps it has', () => {
    const radii: TokenEntry[] = [
      { name: '--radius-sm', type: 'dimension', group: 'radius', value: '4px' },
      { name: '--radius-md', type: 'dimension', group: 'radius', value: '8px' },
    ];
    const scale: TokenScale = { tokens: radii.map((t) => t.name), base: 4, rule: { kind: 'ratio', ratio: 2 } };
    renderWithIcons(<TokenPanel tokens={radii} onChange={() => {}} scales={{ radius: scale }} onScaleChange={() => {}} />);
    const group = within(screen.getByRole('group', { name: 'radius' }));
    expect(group.getAllByRole('slider')).toHaveLength(2);
    expect(group.getByRole('textbox', { name: 'radius base' })).toBeInTheDocument();
  });

  it('draws a generated group’s scale only in a section holding a token it generates', () => {
    const tokens: TokenEntry[] = [
      { name: '--transition-near', type: 'dimension', group: 'transition', value: '4px' },
      { name: '--transition-far', type: 'dimension', group: 'transition', value: '8px' },
      { name: '--transition-time', type: 'duration', group: 'transition', value: '120ms' },
    ];
    const scale: TokenScale = { tokens: ['--transition-near', '--transition-far'], base: 4, rule: { kind: 'ratio', ratio: 2 } };
    renderWithIcons(<TokenPanel tokens={tokens} onChange={() => {}} scales={{ transition: scale }} onScaleChange={() => {}} />);
    expect(section('Size').getByRole('textbox', { name: 'transition base' })).toBeInTheDocument();
    expect(section('Motion').queryByRole('textbox', { name: 'transition base' })).toBeNull();
    expect(section('Motion').getByRole('group', { name: '--transition-time' })).toBeInTheDocument();
  });

  it('refits a scale split across sections to its steps in every section', () => {
    const tokens: TokenEntry[] = [
      { name: '--space-sm', type: 'dimension', group: 'space', value: '4px' },
      { name: '--space-lg', type: 'dimension', group: 'space', value: '20px', overridden: true },
    ];
    const scale: TokenScale = { tokens: ['--space-sm', '--space-lg'], base: 4, rule: { kind: 'factors', factors: [1, 3] } };
    const onScaleChange = vi.fn();
    renderWithIcons(
      <TokenPanel
        tokens={tokens}
        onChange={() => {}}
        scales={{ space: scale }}
        onScaleChange={onScaleChange}
        categorize={(token) => (token.name === '--space-sm' ? 'size' : 'other')}
      />,
    );
    fireEvent.click(section('Size').getByRole('radio', { name: 'step' }));
    expect(onScaleChange).toHaveBeenLastCalledWith('space', { ...scale, rule: { kind: 'step', step: 16 } });
    fireEvent.click(section('Other').getByRole('radio', { name: 'ratio' }));
    expect(onScaleChange).toHaveBeenLastCalledWith('space', { ...scale, rule: { kind: 'ratio', ratio: 5 } });
  });

  it('gives a group’s generator only to the section holding the steps it generates', () => {
    const dim = (name: string, value: string): TokenEntry => ({ name, type: 'dimension', group: 'f', value });
    const tokens = [dim('--f-sm', '12px'), dim('--f-md', '16px'), dim('--f-x', '2px'), dim('--f-y', '4px'), dim('--f-z', '8px')];
    const scale: TokenScale = { tokens: ['--f-sm', '--f-md'], base: 12, rule: { kind: 'step', step: 4 } };
    const [onChange, onScaleChange] = [vi.fn(), vi.fn()];
    renderWithIcons(
      <TokenPanel tokens={tokens} onChange={onChange} scales={{ f: scale }} onScaleChange={onScaleChange} categorize={(t) => (scale.tokens.includes(t.name) ? 'type' : 'size')} />,
    );
    expect(section('Type').getByRole('textbox', { name: 'f base' })).toBeInTheDocument();
    expect(section('Size').getByRole('group', { name: 'f' })).toBeInTheDocument();
    expect(section('Size').queryByRole('textbox', { name: 'f base' })).toBeNull();
    fireEvent.keyDown(section('Size').getByRole('slider', { name: '--f-x' }), { key: 'ArrowRight' });
    expect(onScaleChange).not.toHaveBeenCalled();
    expect(onChange.mock.calls).toEqual([[[{ name: '--f-x', value: '2.1px' }]]]);
  });

  it('keeps a unit on each step of a scale whose units differ', () => {
    const scale: TokenEntry[] = [
      { name: '--tracking-none', type: 'dimension', group: 'tracking', value: '0' },
      { name: '--tracking-wide', type: 'dimension', group: 'tracking', value: '0.06em' },
      { name: '--tracking-wider', type: 'dimension', group: 'tracking', value: '0.08em' },
    ];
    renderWithIcons(<TokenPanel tokens={scale} onChange={() => {}} />);
    expect(within(screen.getByRole('group', { name: 'tracking' })).getAllByText('em')).toHaveLength(2);
  });

  it('names a swatch and its value in a tooltip the moment it is hovered', () => {
    renderWithIcons(<TokenPanel tokens={tokens} onChange={() => {}} />);
    fireEvent.pointerMove(screen.getByRole('button', { name: '--wzl-gray-100' }), { pointerType: 'mouse' });
    fireEvent.pointerEnter(screen.getByRole('button', { name: '--wzl-gray-100' }), { pointerType: 'mouse' });
    expect(screen.getByRole('tooltip')).toHaveTextContent('--wzl-gray-100#e6e7e9');
  });

  it('gives a lone color a swatch and a value field', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenPanel tokens={tokens} onChange={onChange} />);
    const row = within(screen.getByRole('group', { name: '--wzl-focus-ring' }));
    expect(row.getByLabelText('--wzl-focus-ring color')).toHaveValue('#5841b8');
    fireEvent.change(row.getByRole('textbox'), { target: { value: 'red' } });
    expect(onChange).toHaveBeenCalledWith([{ name: '--wzl-focus-ring', value: 'red' }]);
  });

  it('keeps a translucent color’s alpha when its swatch picks a new color', () => {
    const onChange = vi.fn();
    renderWithIcons(
      <TokenPanel tokens={[{ name: '--line', type: 'color', group: 'line', value: 'rgba(230, 231, 233, 0.1)' }]} onChange={onChange} />,
    );
    fireEvent.change(screen.getByLabelText('--line color'), { target: { value: '#ff0000' } });
    expect(onChange).toHaveBeenCalledWith([{ name: '--line', value: '#ff00001a' }]);
  });

  it('edits a dimension as a number, keeping its unit', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenPanel tokens={tokens} onChange={onChange} />);
    const row = within(screen.getByRole('group', { name: '--wzl-space-sm' }));
    const number = row.getByRole('textbox', { name: '--wzl-space-sm value' });
    expect(number).toHaveValue('8');
    expect(row.getByText('px')).toBeInTheDocument();
    act(() => {
      fireEvent.change(number, { target: { value: '12' } });
      fireEvent.blur(number);
    });
    expect(onChange).toHaveBeenCalledWith([{ name: '--wzl-space-sm', value: '12px' }]);
  });

  it('edits a duration as a number of its unit', () => {
    renderWithIcons(<TokenPanel tokens={tokens} onChange={() => {}} />);
    const row = within(screen.getByRole('group', { name: '--wzl-motion-fast' }));
    expect(row.getByRole('textbox', { name: '--wzl-motion-fast value' })).toHaveValue('120');
    expect(row.getByText('ms')).toBeInTheDocument();
  });

  it('shows an unset font weight as unset, with only the nine weights to pick', () => {
    const unset: TokenEntry = { name: '--w', type: 'fontWeight', group: 'w', value: '' };
    renderWithIcons(<TokenPanel tokens={[unset]} onChange={() => {}} />);
    const button = within(screen.getByRole('group', { name: '--w' })).getByRole('button', { name: /--w/ });
    expect(button).toHaveTextContent('unset');
    fireEvent.click(button);
    expect(screen.getAllByRole('option').map((o) => o.textContent))
      .toEqual(['100', '200', '300', '400', '500', '600', '700', '800', '900']);
  });

  it('picks a font weight from the nine CSS weights', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenPanel tokens={tokens} onChange={onChange} />);
    const row = within(screen.getByRole('group', { name: '--wzl-font-weight-bold' }));
    const button = row.getByRole('button', { name: /--wzl-font-weight-bold/ });
    expect(button).toHaveTextContent('400');
    fireEvent.click(button);
    expect(screen.getAllByRole('option').map((o) => o.textContent))
      .toEqual(['100', '200', '300', '400', '500', '600', '700', '800', '900']);
    fireEvent.click(screen.getByRole('option', { name: '700' }));
    expect(onChange).toHaveBeenCalledWith([{ name: '--wzl-font-weight-bold', value: '700' }]);
  });

  it('draws an easing’s curve beside its value', () => {
    renderWithIcons(<TokenPanel tokens={tokens} onChange={() => {}} />);
    const row = within(screen.getByRole('group', { name: '--wzl-ease-out-cubic' }));
    expect(row.getByRole('img', { name: '--wzl-ease-out-cubic curve' })).toBeInTheDocument();
    expect(row.getByRole('textbox')).toHaveValue('cubic-bezier(0.33, 1, 0.68, 1)');
  });

  it('offers Reset on an overridden token, and reports it as a null value', () => {
    const onChange = vi.fn();
    renderWithIcons(
      <TokenPanel
        tokens={tokens.map((t) => (t.name === '--gap' ? { ...t, overridden: true } : t))}
        onChange={onChange}
      />,
    );
    expect(screen.getAllByRole('button', { name: /^Reset / })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Reset --gap' }));
    expect(onChange).toHaveBeenCalledWith([{ name: '--gap', value: null }]);
  });

  it('redraws only the row whose token changed when a consumer rebuilds its entries', () => {
    const onChange = () => {};
    const { rerender } = renderWithIcons(<TokenPanel tokens={tokens} onChange={onChange} />);
    vi.mocked(toHex).mockClear();
    rerender(
      <TokenPanel
        tokens={tokens.map((t) => (t.name === '--wzl-focus-ring' ? { ...t, value: '#123456' } : { ...t }))}
        onChange={onChange}
      />,
    );
    expect(vi.mocked(toHex).mock.calls.map(([value]) => value)).toEqual(['#123456']);
  });

  it('redraws only the family and the scale a changed token is in when a consumer rebuilds its entries and scales', () => {
    const sizes = (group: string): TokenEntry[] =>
      [4, 8, 16].map((n) => ({ name: `--${group}-${n}`, type: 'dimension', group, value: `${n}px` }));
    const colors = (group: string): TokenEntry[] =>
      [1, 2, 3].map((n) => ({ name: `--${group}-${n}`, type: 'color', group, value: `#00000${n}` }));
    const all = [...sizes('space'), ...sizes('radius'), ...colors('gray'), ...colors('accent')];
    const onChange = () => {};
    const onScaleChange = () => {};
    const panel = (edited: readonly string[]) => (
      <TokenPanel
        tokens={all.map((t) => (edited.includes(t.name) ? { ...t, value: t.type === 'color' ? '#123456' : '9px', overridden: true } : { ...t }))}
        scales={{ space: { tokens: sizes('space').map((t) => t.name), base: 8, rule: { kind: 'factors', factors: [0.5, 1, 2] } } }}
        onChange={onChange}
        onScaleChange={onScaleChange}
      />
    );
    const { rerender } = renderWithIcons(panel([]));
    // Each family and scale asks once a render what its reset covers.
    const redrawn = (edited: readonly string[]) => {
      vi.mocked(resetTokens).mockClear();
      rerender(panel(edited));
      return new Set(vi.mocked(resetTokens).mock.calls.map(([, drawn]) => drawn[0]?.group));
    };
    expect(redrawn([])).toEqual(new Set());
    expect(redrawn(['--radius-8'])).toEqual(new Set(['radius']));
    expect(redrawn(['--radius-8', '--gray-2'])).toEqual(new Set(['gray']));
    expect(redrawn(['--gray-2', '--space-4'])).toEqual(new Set(['radius', 'space']));
  });

  it('draws names without namePrefix and keeps the full name in the tooltip', () => {
    renderWithIcons(
      <TokenPanel
        tokens={[{ name: '--wzl-leading', type: 'number', group: 'leading', value: '1.4' }]}
        onChange={() => {}}
        namePrefix="--wzl-"
      />,
    );
    const name = screen.getByText('leading');
    expect(name.getAttribute('title')).toBe('--wzl-leading');
  });

  it('names a group once down the rail for the rows that share it', () => {
    renderWithIcons(
      <TokenPanel
        tokens={[
          { name: '--wzl-checker-a', type: 'color', group: 'checker', value: '#111111' },
          { name: '--wzl-checker-b', type: 'color', group: 'checker', value: '#222222' },
          { name: '--wzl-shadow', type: 'color', group: 'shadow', value: '#000000' },
        ]}
        onChange={() => {}}
        namePrefix="--wzl-"
      />,
    );
    const rail = (name: string) => screen.getByRole('group', { name }).querySelector('span') as HTMLElement;
    expect(rail('--wzl-checker-a').textContent).toBe('checkera');
    expect(rail('--wzl-checker-b').textContent).toBe('checkerb');
    expect(rail('--wzl-checker-b').querySelector('[data-hidden]')?.textContent).toBe('checker');
    expect(rail('--wzl-checker-a').querySelector('[data-hidden]')).toBeNull();
    expect(rail('--wzl-shadow').textContent).toBe('shadow');
  });

  it('names a run of rows once whether or not namePrefix carries the `--`', () => {
    for (const namePrefix of [undefined, 'wzl-', '--wzl-']) {
      const { unmount } = renderWithIcons(
        <TokenPanel
          tokens={[
            { name: '--wzl-font-ui', type: 'fontFamily', group: 'wzl-font', value: 'Oswald' },
            { name: '--wzl-font-mono', type: 'fontFamily', group: 'wzl-font', value: 'Menlo' },
          ]}
          onChange={() => {}}
          namePrefix={namePrefix}
        />,
      );
      const rail = screen.getByRole('group', { name: '--wzl-font-mono' }).querySelector('span') as HTMLElement;
      expect(rail.querySelector('[data-hidden]')?.textContent).toBe(namePrefix ? 'font' : 'wzl-font');
      expect(rail.textContent).toBe(namePrefix ? 'fontmono' : 'wzl-fontmono');
      unmount();
    }
  });

  it('labels a family’s picked step with the group as its rail draws it', () => {
    renderWithIcons(
      <TokenPanel
        tokens={['50', '100', '200'].map((step) => ({ name: `--wzl-gray-${step}`, type: 'color', group: 'wzl-gray', value: '#808080' }))}
        onChange={() => {}}
        namePrefix="--wzl-"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '--wzl-gray-100' }));
    const editor = screen.getByRole('group', { name: '--wzl-gray-100' });
    expect(editor.querySelector('span')?.textContent).toBe('gray 100');
  });

  it('labels a family’s picked step without namePrefix, though its names share nothing else', () => {
    renderWithIcons(
      <TokenPanel
        tokens={['--wzl-accent', '--brand-accent', '--neutral-accent'].map((name) => ({ name, type: 'color', group: 'palette', value: '#808080' }))}
        onChange={() => {}}
        namePrefix="--wzl-"
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '--wzl-accent' }));
    const editor = screen.getByRole('group', { name: '--wzl-accent' });
    expect(editor.querySelector('span')?.textContent).not.toMatch(/wzl/);
  });

  it('labels a family’s picked step by its own name when the group is no part of it', () => {
    renderWithIcons(
      <TokenPanel
        tokens={['primary', 'secondary', 'accent'].map((step) => ({ name: `--brand-${step}`, type: 'color', group: 'palette', value: '#808080' }))}
        onChange={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '--brand-primary' }));
    expect(screen.getByRole('group', { name: '--brand-primary' }).querySelector('span')?.textContent).toBe('brand-primary');
  });

  it('shows the group on a run’s row named as the group, wherever it stands', () => {
    renderWithIcons(
      <TokenPanel
        tokens={[
          { name: '--wzl-space-1', type: 'string', group: 'space', value: 'a' },
          { name: '--wzl-space', type: 'string', group: 'space', value: 'b' },
        ]}
        onChange={() => {}}
        namePrefix="--wzl-"
      />,
    );
    const rail = screen.getByRole('group', { name: '--wzl-space' }).querySelector('span') as HTMLElement;
    expect(rail.textContent).toBe('space');
    expect(rail.querySelector('[data-hidden]')).toBeNull();
  });

  it('leaves a token alone when its number field is focused and blurred untouched', () => {
    const onChange = vi.fn();
    renderWithIcons(
      <TokenPanel
        tokens={[{ name: '--wzl-line', type: 'dimension', group: 'line', value: '0.33333rem' }]}
        onChange={onChange}
      />,
    );
    const field = screen.getByRole('textbox', { name: '--wzl-line value' });
    act(() => field.focus());
    act(() => field.blur());
    expect(onChange).not.toHaveBeenCalled();
  });
});
