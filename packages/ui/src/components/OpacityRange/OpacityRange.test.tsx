import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describeEditProtocol } from '../../testing/describeEditProtocol.fixtures';
import { OpacityRange } from './OpacityRange';
import s from './OpacityRange.module.css';

const css = readFileSync(resolve(__dirname, 'OpacityRange.module.css'), 'utf8');

const range = () => screen.getByLabelText<HTMLInputElement>('Fill opacity');
const slide = (pct: number) => fireEvent.input(range(), { target: { value: String(pct) } });

/** A caller that writes each preview back rounded to 8-bit alpha. */
function Rounding({ onInput }: { onInput: (alpha: number) => void }) {
  const [alpha, setAlpha] = useState(127 / 255);
  return (
    <OpacityRange
      aria-label="Fill"
      value={alpha}
      onInput={(a) => { onInput(a); setAlpha(Math.round(a * 255) / 255); }}
      onChange={() => {}}
    />
  );
}

const at = (clientX: number) => ({ clientX, clientY: 0 });

describeEditProtocol<number>('OpacityRange', {
  value: 0.404,
  render: (value, { onInput, onChange, onCancel }, hold) => (
    <OpacityRange aria-label="Fill" value={value} onInput={onInput} onChange={onChange!} onCancel={onCancel} {...hold} />
  ),
  drawn: () => [range().value, range().nextElementSibling!.textContent],
  drag: {
    target: range, from: at(40), to: at(55), past: at(70),
    // A browser sends an input only where the value moves.
    native: {
      input: ({ clientX }) => { if (range().value !== String(clientX)) slide(clientX); },
      change: () => { fireEvent.change(range()); },
    },
  },
});

describe('OpacityRange', () => {
  it('clears a commit-only draft when the owner changes alpha within the same percent', () => {
    const onChange = vi.fn();
    const { rerender } = render(<OpacityRange aria-label="Fill" value={127 / 255} onChange={onChange} />);
    fireEvent.pointerDown(range());
    slide(70);
    expect(range().value).toBe('70');
    rerender(<OpacityRange aria-label="Fill" value={128 / 255} onChange={onChange} />);
    expect(range().value).toBe('50');
    fireEvent.pointerUp(range());
    expect(onChange).not.toHaveBeenCalled();
  });

  it('shows the drag in its readout and commits the alpha once at the end', () => {
    const onChange = vi.fn();
    const { container } = render(<OpacityRange aria-label="Fill" value={0.4} onChange={onChange} />);
    fireEvent.pointerDown(range());
    slide(55);
    slide(70);
    expect(container.textContent).toContain('70%');
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(range(), { target: { value: '70' } });
    expect(onChange.mock.calls).toEqual([[0.7]]);
  });

  it('puts back the exact alpha it began from, where the track holds only whole percents', () => {
    const onInput = vi.fn();
    render(<OpacityRange aria-label="Fill" value={0.004} onInput={onInput} onChange={() => {}} />);
    fireEvent.pointerDown(range());
    slide(80);
    fireEvent.keyDown(range(), { key: 'Escape' });
    expect(onInput.mock.calls.map((c) => c[0])).toEqual([0.8, 0.004]);
  });

  it('keeps the exact starting alpha through previews a caller rounds to 8-bit alpha', () => {
    const onInput = vi.fn();
    render(<Rounding onInput={onInput} />);
    fireEvent.pointerDown(range());
    slide(70);
    fireEvent.keyDown(range(), { key: 'Escape' });
    expect(onInput.mock.calls.at(-1)![0]).toBe(127 / 255);
  });

  it('draws a range disabled for a reason as dead as one disabled outright', () => {
    render(<OpacityRange aria-label="Fill" value={0.4} onChange={() => {}} disabled disabledReason="Locked layer" />);
    expect(range()).toHaveClass(s.range!);
    expect(range()).toHaveAttribute('data-disabled');
    for (const part of ['-webkit-slider-runnable-track', '-moz-range-track', '-webkit-slider-thumb', '-moz-range-thumb']) {
      expect(css).toContain(`.range:is(:disabled, [data-disabled], [aria-readonly="true"])::${part}`);
    }
  });

  it('takes the accent fill off a dead range, and the bevel off its thumb', () => {
    const rule = (sel: string): string | undefined => css.split(`${sel} {`)[1]?.split('}')[0];
    expect(rule('.range:is(:disabled, [data-disabled], [aria-readonly="true"])')).toContain('--wzl-range-bg: transparent;');
    for (const part of ['-webkit-slider-thumb', '-moz-range-thumb']) {
      expect(rule(`.range:is(:disabled, [data-disabled], [aria-readonly="true"])::${part}`)).toContain('box-shadow: none;');
    }
  });
});
