import { fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { TokenPanel } from './TokenPanel';
import type { OnTokenChange, TokenChange, TokenEntry, TokenScale } from './tokenTypes';

const NAMES = ['--space-sm', '--space-lg'];
const scale: TokenScale = { tokens: NAMES, base: 4, rule: { kind: 'factors', factors: [1, 3] } };

const token = (name: string, value: string, overridden = false): TokenEntry => ({ name, type: 'dimension', group: 'space', value, overridden });
const section = (name: string) => within(screen.getByRole('region', { name }));
const apart = (t: TokenEntry) => (t.name === '--space-sm' ? 'size' as const : 'other' as const);

/** Draws both sections' sliders 1000 px wide, and drags `el` a few px to the right of its middle. */
function drag(el: HTMLElement): void {
  el.parentElement!.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 24);
  fireEvent.pointerDown(el, { clientX: 500, clientY: 12, pointerId: 1, button: 0 });
  fireEvent.pointerMove(document, { clientX: 800, clientY: 12, pointerId: 1 });
}

describe('a scale split across sections', () => {
  it('moves a step alone while another section holds a value of its own', () => {
    const others = [token('--space-lg', '20px', true), token('--space-lg', 'calc(1rem + 2px)', true), token('--space-lg', '12rem', true)];
    for (const other of others) {
      const [onChange, onScaleChange] = [vi.fn(), vi.fn()];
      const { unmount } = renderWithIcons(
        <TokenPanel tokens={[token('--space-sm', '4px'), other]} categorize={apart} scales={{ space: scale }} onChange={onChange} onScaleChange={onScaleChange} />,
      );
      fireEvent.keyDown(section('Size').getByRole('slider'), { key: 'ArrowRight' });
      expect(onScaleChange).not.toHaveBeenCalled();
      expect(onChange.mock.calls).toEqual([[[{ name: '--space-sm', value: '5px' }]]]);
      unmount();
    }
  });

  it('edits a factor while another section holds a generated zero, bare or with its unit', () => {
    const zeroed: TokenScale = { tokens: ['--space-0', ...NAMES], base: 8, rule: { kind: 'factors', factors: [0, 1, 2] } };
    const calls = ['0', '0px'].map((zero) => {
      const [onChange, onScaleChange] = [vi.fn(), vi.fn()];
      const tokens = [token('--space-0', zero), token('--space-sm', '8px'), token('--space-lg', '16px')];
      const { unmount } = renderWithIcons(
        <TokenPanel tokens={tokens} categorize={(t) => (t.name === '--space-0' ? 'other' : 'size')} scales={{ space: zeroed }} onChange={onChange} onScaleChange={onScaleChange} />,
      );
      fireEvent.keyDown(section('Size').getByRole('slider', { name: '--space-sm' }), { key: 'ArrowRight' });
      expect(onChange).not.toHaveBeenCalled();
      expect(onScaleChange).toHaveBeenCalledTimes(1);
      unmount();
      return onScaleChange.mock.calls;
    });
    expect(calls[0]).toEqual(calls[1]);
  });

  it('resets the overrides of every section from either, in one call', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenPanel tokens={[token('--space-sm', '5px', true), token('--space-lg', '20px', true)]} categorize={apart} scales={{ space: scale }} onChange={onChange} />);
    const all = [NAMES.map((name) => ({ name, value: null }))];
    for (const name of ['Size', 'Other']) {
      onChange.mockClear();
      fireEvent.click(section(name).getByRole('button', { name: 'Reset space' }));
      expect(onChange.mock.calls).toEqual([all]);
    }
  });

  it('resets the steps a filter leaves out, and offers to while only one of those is overridden', () => {
    const onChange = vi.fn();
    const tokens = [token('--space-sm', '4px'), token('--space-lg', '20px', true)];
    renderWithIcons(<TokenPanel tokens={tokens} shown={new Set(['--space-sm'])} scales={{ space: scale }} onChange={onChange} />);
    expect(screen.queryByRole('group', { name: '--space-lg' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reset space' }));
    expect(onChange.mock.calls).toEqual([[[{ name: '--space-lg', value: null }]]]);
  });

  it('puts back both sections’ steps when a factor drag is canceled', () => {
    function Host() {
      const [over, setOver] = useState<Record<string, string>>({});
      const write: OnTokenChange = (changes) =>
        setOver((was) => ({ ...Object.fromEntries(Object.entries(was).filter(([name]) => !changes.some((c) => c.name === name))), ...Object.fromEntries(changes.flatMap((c) => (c.value === null ? [] : [[c.name, c.value]]))) }));
      const regenerate = (_: string, { base, rule }: TokenScale, steps?: readonly TokenChange[]) => {
        if (rule.kind === 'factors') setOver(Object.fromEntries(NAMES.map((name, i) => [name, `${base * rule.factors[i]!}px`])));
        if (steps) write(steps);
      };
      const tokens = NAMES.map((name, i) => token(name, over[name] ?? `${[4, 12][i]}px`, name in over));
      return <TokenPanel tokens={tokens} categorize={apart} scales={{ space: scale }} onInput={write} onChange={write} onScaleInput={regenerate} onScaleChange={regenerate} />;
    }
    renderWithIcons(<Host />);
    const step = section('Size').getByRole('slider');
    drag(step);
    expect(section('Other').getByRole('button', { name: 'Reset --space-lg' })).toBeInTheDocument();
    fireEvent.keyDown(step, { key: 'Escape' });
    expect(screen.queryAllByRole('button', { name: /^Reset / })).toHaveLength(0);
  });

  it('resets a color family’s overrides in every section', () => {
    const onChange = vi.fn();
    const colors = ['a', 'b', 'c', 'd', 'e', 'f'].map((step): TokenEntry => ({ name: `--c-${step}`, type: 'color', group: 'c', value: '#112233', overridden: step === 'a' || step === 'f' }));
    renderWithIcons(<TokenPanel tokens={colors} categorize={(t) => (t.name < '--c-d' ? 'color' : 'other')} onChange={onChange} />);
    fireEvent.click(section('Color').getByRole('button', { name: 'Reset c' }));
    expect(onChange.mock.calls).toEqual([[[{ name: '--c-a', value: null }, { name: '--c-f', value: null }]]]);
  });
});
