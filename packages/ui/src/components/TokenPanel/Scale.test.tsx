import { fireEvent, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithIcons } from '../../testing/withIcons';
import { describeEditProtocol } from '../../testing/describeEditProtocol.fixtures';
import { I18nProvider } from '../../useFieldLocale';
import { TokenPanel } from './TokenPanel';
import type { OnTokenChange, TokenChange, TokenEntry, TokenScale } from './tokenTypes';

const px = (group: string, amounts: readonly number[], unit = 'px'): TokenEntry[] =>
  amounts.map((n, i) => ({ name: `--${group}-${i}`, type: 'dimension', group, value: `${n}${unit}` }));

const slider = (group: string, name: string) => within(screen.getByRole('group', { name: group })).getByRole('slider', { name });
const bound = (el: HTMLElement, side: 'min' | 'max' | 'now') => Number(el.getAttribute(`aria-value${side}`));

/** Lay the slider's rail 1000 px wide, and answer where on it an amount sits on a log track from `lo` to `hi`. */
function rail(thumb: HTMLElement, lo: number, hi: number) {
  thumb.parentElement!.getBoundingClientRect = () =>
    ({ x: 0, y: 0, left: 0, top: 0, width: 1000, height: 24, right: 1000, bottom: 24, toJSON: () => ({}) }) as DOMRect;
  return (amount: number, extra: object = {}) => ({
    clientX: ((Math.log2(amount) - Math.log2(lo)) / (Math.log2(hi) - Math.log2(lo))) * 1000,
    clientY: 12,
    pointerId: 1,
    ...extra,
  });
}

/** A consumer holding its tokens, previews included: a value overrides a step, and null puts back the one it started with. */
function Live({ start, onChange }: { start: readonly TokenEntry[]; onChange?: OnTokenChange }) {
  const [held, setHeld] = useState(start);
  const write: OnTokenChange = (changes) => {
    onChange?.(changes);
    setHeld((was) =>
      was.map((t, i) => {
        const change = changes.find(({ name }) => name === t.name);
        return !change ? t : change.value === null ? start[i]! : { ...t, value: change.value, overridden: true };
      }),
    );
  };
  return <TokenPanel tokens={held} onInput={write} onChange={write} />;
}

const AMOUNTS = [8, 16, 32, 32];
type Overrides = Record<string, string | null>;
const byName = (changes: readonly TokenChange[]): Overrides => Object.fromEntries(changes.map(({ name, value }) => [name, value]));
const NONE: Overrides = { '--s-0': null, '--s-1': null, '--s-2': null, '--s-3': null };
const scaleAt = (amount: number) => {
  const { clientX, clientY } = rail(slider('s', '--s-1'), 5, 48)(amount);
  return { clientX, clientY };
};
const readout = () => screen.getByRole('slider', { name: '--s-1' }).getAttribute('aria-valuetext');

describeEditProtocol<Overrides>('TokenPanel, a step of a scale,', {
  value: NONE,
  render: (value, { onInput, onChange, onCancel }, hold) => (
    <TokenPanel
      tokens={px('s', AMOUNTS).filter((t) => t.name in value).map((t) => ({ ...t, value: value[t.name] ?? t.value, overridden: value[t.name] !== null }))}
      onInput={onInput && ((changes) => onInput({ ...value, ...byName(changes) }))} onChange={(changes) => onChange!({ ...value, ...byName(changes) })}
      onCancel={onCancel} {...hold}
    />
  ),
  drawn: readout,
  drag: {
    target: () => slider('s', '--s-1'), get from() { return scaleAt(16); }, get to() { return scaleAt(20); }, get past() { return scaleAt(24); },
    second: () => slider('s', '--s-2'),
  },
  key: { target: () => slider('s', '--s-1'), key: 'ArrowRight' },
  // A group of fewer than three draws as rows, with no slider.
  without: ({ '--s-1': _, ...rest }) => rest,
  elsewhere: (value) => ({ ...value, '--s-2': '40px' }),
});

describeEditProtocol<readonly number[]>('TokenPanel, a factor of a generated scale,', {
  value: [0.5, 1, 2],
  render: (factors, { onInput, onChange, onCancel }, hold) => {
    const scale: TokenScale = { tokens: ['--s-0', '--s-1', '--s-2'], base: 16, rule: { kind: 'factors', factors } };
    const to = (next: TokenScale) => (next.rule.kind === 'factors' ? next.rule.factors : []);
    return (
      <TokenPanel
        tokens={px('s', factors.map((f) => f * 16))} scales={{ s: scale }} onChange={() => {}}
        onInput={onInput && (() => {})} onScaleInput={onInput && ((_, next) => onInput(to(next)))} onScaleChange={(_, next) => onChange!(to(next))}
        onCancel={onCancel} {...hold}
      />
    );
  },
  drawn: readout,
  drag: {
    target: () => slider('s', '--s-1'), get from() { return scaleAt(16); }, get to() { return scaleAt(20); }, get past() { return scaleAt(24); },
    second: () => slider('s', '--s-2'),
  },
  key: { target: () => slider('s', '--s-1'), key: 'ArrowRight' },
});

describe('Scale slider', () => {
  it('matches its common unit however the steps spell it', () => {
    renderWithIcons(<TokenPanel tokens={[...px('s', [4], 'PX'), ...px('s', [8, 16]).map((t, i) => ({ ...t, name: `--t-${i}` }))]} onChange={() => {}} />);
    expect(within(screen.getByRole('group', { name: 's' })).getAllByRole('slider')).toHaveLength(3);
  });

  it('writes its amounts as the fields under it do in their locale', () => {
    renderWithIcons(<I18nProvider locale="de-DE"><TokenPanel tokens={px('s', [1.25, 2, 4], 'rem')} onChange={() => {}} /></I18nProvider>);
    expect(screen.getByRole('textbox', { name: '--s-0 value' })).toHaveValue('1,25');
    expect(slider('s', '--s-0')).toHaveAttribute('aria-valuetext', '1,25rem');
    expect(screen.getByText('1,25')).toBeInTheDocument();
  });

  it('starts its track no lower than the smallest amount it can write', () => {
    renderWithIcons(<TokenPanel tokens={px('s', [0.0001, 0.0002, 0.0004], 'rem')} onChange={() => {}} />);
    expect(bound(slider('s', '--s-0'), 'min')).toBe(Math.log2(0.0001));
  });

  it('writes and announces the ends of its track alike, and an end past the smallest step it can hold', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenPanel tokens={px('s', [5, 8, 12])} onChange={onChange} />);
    expect(bound(slider('s', '--s-0'), 'min')).toBe(Math.log2(3));
    fireEvent.keyDown(slider('s', '--s-0'), { key: 'Home' });
    fireEvent.keyDown(slider('s', '--s-2'), { key: 'End' });
    expect(onChange.mock.calls).toEqual([[[{ name: '--s-0', value: '3px' }]], [[{ name: '--s-2', value: '18px' }]]]);
  });

  it('never announces a value outside its range while a step is dragged past its end', () => {
    renderWithIcons(<TokenPanel tokens={px('s', [8, 16, 31.5])} onChange={() => {}} />);
    const at = rail(slider('s', '--s-0'), 5.3, 47.3);
    fireEvent.pointerDown(slider('s', '--s-0'), { ...at(8), button: 0 });
    fireEvent.pointerMove(document, at(1));
    expect(slider('s', '--s-0')).toHaveAttribute('aria-valuetext', '5.3px');
    expect(bound(slider('s', '--s-0'), 'now')).toBe(bound(slider('s', '--s-0'), 'min'));
    fireEvent.pointerUp(document, at(1));
  });

  it('draws no track for steps all finer than it writes, and leaves their fields', () => {
    renderWithIcons(<TokenPanel tokens={px('s', [0.00001, 0.000015, 0.00002], 'em')} onChange={() => {}} />);
    expect(screen.queryAllByRole('slider')).toHaveLength(0);
    expect(screen.getAllByRole('textbox')).toHaveLength(3);
  });

  it('keeps the places a drag began with as its previews come back rounder', () => {
    renderWithIcons(<Live start={px('s', [8, 16.5, 32])} />);
    const at = rail(slider('s', '--s-1'), 5.3, 48);
    fireEvent.pointerDown(slider('s', '--s-1'), { ...at(16.5), button: 0 });
    fireEvent.pointerMove(document, at(16));
    fireEvent.pointerMove(document, at(16.4));
    expect(slider('s', '--s-1')).toHaveAttribute('aria-valuetext', '16.4px');
    fireEvent.pointerUp(document, at(16.4));
    expect(slider('s', '--s-1')).toHaveAttribute('aria-valuetext', '16.4px');
  });

  it('drags to every amount it writes, however large', () => {
    renderWithIcons(<TokenPanel tokens={px('s', [8, 16, 2000])} onChange={() => {}} />);
    const at = rail(slider('s', '--s-2'), 5, 3000);
    fireEvent.pointerDown(slider('s', '--s-2'), { ...at(2000), button: 0 });
    for (let n = 2001; n <= 2010; n++) {
      fireEvent.pointerMove(document, at(n));
      expect(slider('s', '--s-2')).toHaveAttribute('aria-valuetext', `${n}px`);
    }
    fireEvent.pointerUp(document, at(2010));
  });

  it('holds its track still while the largest step is dragged toward its end', () => {
    renderWithIcons(<Live start={px('s', [8, 16, 32])} />);
    const at = rail(slider('s', '--s-2'), 5, 48);
    fireEvent.pointerDown(slider('s', '--s-2'), { ...at(32), button: 0 });
    fireEvent.pointerMove(document, at(45));
    expect(bound(slider('s', '--s-2'), 'max')).toBe(Math.log2(48));
    fireEvent.pointerUp(document, at(45));
  });

  it('lets go of its track when the window loses the drag', () => {
    const { rerender } = renderWithIcons(<TokenPanel tokens={px('s', [8, 16, 32])} onChange={() => {}} />);
    const at = rail(slider('s', '--s-2'), 5, 48);
    fireEvent.pointerDown(slider('s', '--s-2'), { ...at(32), button: 0 });
    fireEvent.pointerMove(document, at(24));
    fireEvent.blur(window);
    rerender(<TokenPanel tokens={px('s', [1, 2, 4])} onChange={() => {}} />);
    expect(bound(slider('s', '--s-2'), 'max')).toBe(Math.log2(6));
  });

  it('refits its track when a move with no button held ends the drag', () => {
    renderWithIcons(<Live start={px('s', [8, 16, 32])} />);
    const at = rail(slider('s', '--s-2'), 5, 48);
    fireEvent.pointerDown(slider('s', '--s-2'), { ...at(32), button: 0, buttons: 1 });
    fireEvent.pointerMove(document, at(24, { buttons: 1 }));
    fireEvent.pointerMove(document, at(24, { buttons: 0 }));
    expect(bound(slider('s', '--s-2'), 'max')).toBe(Math.log2(36));
  });

  it('keeps the first finger’s drag to put back when a second finger presses', () => {
    renderWithIcons(<Live start={px('s', [8, 16, 32])} />);
    const at = rail(slider('s', '--s-1'), 5, 48);
    fireEvent.pointerDown(slider('s', '--s-1'), { ...at(16), button: 0, pointerType: 'touch' });
    fireEvent.pointerMove(document, at(20, { pointerType: 'touch' }));
    expect(slider('s', '--s-1')).toHaveAttribute('aria-valuetext', '20px');
    fireEvent.pointerDown(slider('s', '--s-2'), { ...at(32), pointerId: 2, button: 0, pointerType: 'touch' });
    fireEvent.pointerCancel(document, { pointerId: 1, pointerType: 'touch' });
    expect(slider('s', '--s-1')).toHaveAttribute('aria-valuetext', '16px');
    expect(screen.queryByRole('button', { name: 'Reset --s-1' })).toBeNull();
  });

  it('writes only the step it drags when the host changes another mid-drag', () => {
    const onChange = vi.fn();
    const { rerender } = renderWithIcons(<TokenPanel tokens={px('s', [8, 16, 32])} onChange={onChange} />);
    const at = rail(slider('s', '--s-0'), 5, 48);
    fireEvent.pointerDown(slider('s', '--s-0'), { ...at(8), button: 0 });
    const [a, b, c] = px('s', [8, 16, 32]);
    rerender(<TokenPanel tokens={[a!, b!, { ...c!, value: '40px' }]} onChange={onChange} />);
    fireEvent.pointerMove(document, at(10));
    fireEvent.pointerUp(document, at(10));
    expect(onChange.mock.calls).toEqual([[[{ name: '--s-0', value: '10px' }]]]);
  });

  it('writes only the step it drags when the host reorders the steps mid-drag', () => {
    const onChange = vi.fn();
    const { rerender } = renderWithIcons(<TokenPanel tokens={px('s', [8, 16, 32])} onChange={onChange} />);
    const at = rail(slider('s', '--s-0'), 5, 48);
    fireEvent.pointerDown(slider('s', '--s-0'), { ...at(8), button: 0 });
    const [a, b, c] = px('s', [8, 16, 32]);
    rerender(<TokenPanel tokens={[{ ...b!, value: '18px' }, a!, c!]} onChange={onChange} />);
    fireEvent.pointerMove(document, at(10));
    fireEvent.pointerUp(document, at(10));
    expect(onChange.mock.calls).toEqual([[[{ name: '--s-0', value: '10px' }]]]);
  });

  it('drops the override a drag wrote when it ends where it began', () => {
    const onChange = vi.fn();
    renderWithIcons(<Live start={px('s', [8, 16, 32])} onChange={onChange} />);
    const at = rail(slider('s', '--s-1'), 5, 48);
    fireEvent.pointerDown(slider('s', '--s-1'), { ...at(16), button: 0 });
    fireEvent.pointerMove(document, at(20));
    fireEvent.pointerMove(document, at(16));
    fireEvent.pointerUp(document, at(16));
    expect(onChange.mock.calls).toEqual([[[{ name: '--s-1', value: '20px' }]], [[{ name: '--s-1', value: null }]]]);
    expect(screen.queryByRole('button', { name: 'Reset --s-1' })).toBeNull();
  });

  it.each([['with onInput', true], ['without onInput', false]] as const)(
    'ends a drag, %s, when the host puts its scale in another unit, and the next press works on the new track',
    (_, previews) => {
      const [onInput, onChange, onCancel] = [vi.fn(), vi.fn(), vi.fn()];
      const panel = (unit: string, amounts: readonly number[]) => (
        <TokenPanel tokens={px('s', amounts, unit)} onChange={onChange} onInput={previews ? onInput : undefined} onCancel={onCancel} />
      );
      const { rerender } = renderWithIcons(panel('px', [4, 8, 16]));
      const at = rail(slider('s', '--s-1'), 2, 24);
      fireEvent.pointerDown(slider('s', '--s-1'), { ...at(8), button: 0 });
      fireEvent.pointerMove(document, at(10));
      onInput.mockClear();
      rerender(panel('rem', [0.25, 0.5, 1]));
      fireEvent.pointerMove(document, at(12));
      fireEvent.pointerUp(document, at(12));
      expect(onInput).not.toHaveBeenCalled();
      expect(onChange).not.toHaveBeenCalled();
      expect(onCancel).toHaveBeenCalledTimes(1);
      const rem = rail(slider('s', '--s-1'), 0.16, 1.5);
      fireEvent.pointerDown(slider('s', '--s-1'), { ...rem(0.5), button: 0 });
      fireEvent.pointerMove(document, rem(0.6));
      fireEvent.pointerUp(document, rem(0.6));
      expect(onChange.mock.calls).toEqual([[[{ name: '--s-1', value: '0.6rem' }]]]);
    },
  );

  it('never raises a step on ArrowDown, though it is finer than the slider writes', () => {
    const onChange = vi.fn();
    renderWithIcons(<TokenPanel tokens={px('s', [0.00005, 0.001, 0.002], 'em')} onChange={onChange} />);
    fireEvent.keyDown(slider('s', '--s-0'), { key: 'ArrowDown' });
    expect(onChange).not.toHaveBeenCalled();
  });
});

/** A host like forge's: its steps stand where `scale` puts them, and every callback, the rule's included, writes overrides
 *  into one map, a rule's regenerating each of its steps. */
function forgeHost(scale: TokenScale, { previewsSteps = true } = {}) {
  const names = scale.tokens;
  const group = names[0]!.replace(/^--|-\d+$/g, '');
  return function Forge() {
    const [over, setOver] = useState<Record<string, string>>({});
    const factors = scale.rule.kind === 'factors' ? scale.rule.factors : [];
    const tokens = names.map((name, i) => ({
      name, type: 'dimension', group, value: over[name] ?? `${Math.round(scale.base * factors[i]! * 1e4) / 1e4}px`, overridden: name in over,
    }));
    const write: OnTokenChange = (changes) =>
      setOver((was) => {
        const next = { ...was };
        for (const { name, value } of changes) {
          if (value === null) delete next[name];
          else next[name] = value;
        }
        return next;
      });
    const regenerate = (_: string, next: TokenScale, steps?: readonly TokenChange[]) => {
      if (next.rule.kind !== 'factors') return;
      const { base, rule } = next;
      setOver((was) => ({ ...was, ...Object.fromEntries(names.map((n, i) => [n, `${base * rule.factors[i]!}px`])) }));
      if (steps) write(steps);
    };
    return (
      <TokenPanel
        tokens={tokens} scales={{ [group]: scale }} onInput={previewsSteps ? write : undefined} onChange={write} onScaleInput={regenerate} onScaleChange={regenerate}
      />
    );
  };
}

describe('Scale slider on a generated scale', () => {
  const stock: TokenScale = { tokens: ['--f-0', '--f-1', '--f-2'], base: 10, rule: { kind: 'factors', factors: [1, 1.2, 1.8] } };

  it('moves a step by the least amount its grid writes, to a factor that regenerates that amount', () => {
    const onScaleChange = vi.fn();
    const scale: TokenScale = { tokens: ['--f-0', '--f-1', '--f-2'], base: 100, rule: { kind: 'factors', factors: [0.01, 0.02, 0.031234] } };
    renderWithIcons(<TokenPanel tokens={px('f', [1, 2, 3.1234])} onChange={() => {}} scales={{ f: scale }} onScaleChange={onScaleChange} />);
    fireEvent.keyDown(slider('f', '--f-0'), { key: 'ArrowRight' });
    expect(onScaleChange.mock.calls).toEqual([['f', { ...scale, rule: { kind: 'factors', factors: [1.0001 / 100, 0.02, 0.031234] } }]]);
  });

  it('keeps a move to an amount the grid writes, though its factor holds more places than a field shows', () => {
    const onScaleChange = vi.fn();
    const scale: TokenScale = { tokens: ['--f-0', '--f-1', '--f-2'], base: 100, rule: { kind: 'factors', factors: [0.005, 0.00725, 0.01] } };
    renderWithIcons(<TokenPanel tokens={px('f', [0.5, 0.725, 1])} onChange={() => {}} scales={{ f: scale }} onScaleChange={onScaleChange} />);
    fireEvent.keyDown(slider('f', '--f-0'), { key: 'ArrowRight' });
    expect(onScaleChange.mock.calls).toEqual([['f', { ...scale, rule: { kind: 'factors', factors: [0.501 / 100, 0.00725, 0.01] } }]]);
  });

  it('commits the end of its track when a factor drag ends there, not an amount past it', () => {
    const onScaleChange = vi.fn();
    const scale: TokenScale = { tokens: ['--x-0', '--x-1', '--x-2'], base: 1000, rule: { kind: 'factors', factors: [0.00005, 0.00008, 0.0001] } };
    renderWithIcons(<TokenPanel tokens={px('x', [0.05, 0.08, 0.1])} onChange={() => {}} scales={{ x: scale }} onScaleChange={onScaleChange} />);
    expect(bound(slider('x', '--x-2'), 'max')).toBe(Math.log2(0.15));
    const at = rail(slider('x', '--x-2'), 0.03, 0.15);
    fireEvent.pointerDown(slider('x', '--x-2'), { ...at(0.1), button: 0 });
    fireEvent.pointerMove(document, at(0.15));
    expect(slider('x', '--x-2')).toHaveAttribute('aria-valuetext', '0.15px');
    fireEvent.pointerUp(document, at(0.15));
    expect(onScaleChange.mock.calls).toEqual([['x', { ...scale, rule: { kind: 'factors', factors: [0.00005, 0.00008, 0.15 / 1000] } }]]);
  });

  it('draws an unpreviewed factor drag as the rule it commits generates it', () => {
    const onScaleChange = vi.fn();
    const scale: TokenScale = { tokens: ['--h-0', '--h-1'], base: 14, rule: { kind: 'factors', factors: [0.5, 1] } };
    renderWithIcons(<TokenPanel tokens={px('h', [7, 14])} onChange={() => {}} scales={{ h: scale }} onScaleChange={onScaleChange} />);
    const at = rail(slider('h', '--h-0'), 4, 21);
    fireEvent.pointerDown(slider('h', '--h-0'), { ...at(7), button: 0 });
    fireEvent.pointerMove(document, at(8));
    expect(slider('h', '--h-0')).toHaveAttribute('aria-valuetext', '8px');
    fireEvent.pointerUp(document, at(8));
    const [[, committed]] = onScaleChange.mock.calls as [[string, TokenScale]];
    const factor = committed.rule.kind === 'factors' ? committed.rule.factors[0]! : NaN;
    expect(new Intl.NumberFormat('en-US', { maximumFractionDigits: 4 }).format(14 * factor)).toBe('8');
  });

  it('edits a dragged step alone while another holds a value of its own', () => {
    const onChange = vi.fn();
    const onScaleChange = vi.fn();
    const tokens = px('f', [10, 13, 18]).map((t, i) => (i === 1 ? { ...t, overridden: true } : t));
    renderWithIcons(<TokenPanel tokens={tokens} onChange={onChange} scales={{ f: stock }} onScaleChange={onScaleChange} />);
    fireEvent.keyDown(slider('f', '--f-2'), { key: 'ArrowRight' });
    expect(onScaleChange).not.toHaveBeenCalled();
    expect(onChange.mock.calls).toEqual([[[{ name: '--f-2', value: '19px' }]]]);
  });

  it.each([['with onInput', true], ['given onScaleInput alone', false]] as const)(
    'leaves no step overridden when Escape cancels a factor drag of a stock scale, %s',
    (_, previewsSteps) => {
      const Forge = forgeHost(stock, { previewsSteps });
      renderWithIcons(<Forge />);
      const at = rail(slider('f', '--f-1'), 6, 27);
      fireEvent.pointerDown(slider('f', '--f-1'), { ...at(12), button: 0 });
      fireEvent.pointerMove(document, at(14));
      expect(screen.getAllByRole('button', { name: /^Reset --f-/ })).toHaveLength(3);
      fireEvent.keyDown(slider('f', '--f-1'), { key: 'Escape' });
      fireEvent.pointerUp(document, at(14));
      expect(screen.queryAllByRole('button', { name: /^Reset --f-/ })).toHaveLength(0);
      expect(slider('f', '--f-1')).toHaveAttribute('aria-valuetext', '12px');
    },
  );

  it('keeps a factor drag a factor edit through amounts whose factor a field would round to nothing', () => {
    const coarse: TokenScale = { tokens: ['--c-0', '--c-1', '--c-2'], base: 100000, rule: { kind: 'factors', factors: [0.00004, 0.0002, 0.0004] } };
    const Forge = forgeHost(coarse);
    renderWithIcons(<Forge />);
    const thumb = () => slider('c', '--c-1');
    const at = rail(thumb(), 2, 60);
    fireEvent.pointerDown(thumb(), { ...at(20), button: 0 });
    fireEvent.pointerMove(document, at(3));
    expect(thumb()).toHaveAttribute('aria-valuetext', '3px');
    fireEvent.pointerMove(document, at(11));
    expect(thumb()).toHaveAttribute('aria-valuetext', '11px');
    fireEvent.pointerUp(document, at(11));
    expect(thumb()).toHaveAttribute('aria-valuetext', '11px');
  });

  it('refits its rule from what a step left out of the list would be, not the base', () => {
    const onScaleChange = vi.fn();
    renderWithIcons(<TokenPanel tokens={px('f', [12]).map((t) => ({ ...t, name: '--f-1' }))} onChange={() => {}} scales={{ f: stock }} onScaleChange={onScaleChange} />);
    fireEvent.click(within(screen.getByRole('group', { name: 'f' })).getByRole('radio', { name: 'step' }));
    expect(onScaleChange).toHaveBeenLastCalledWith('f', { ...stock, base: 10, rule: { kind: 'step', step: 4 } });
  });
});

describe('Scale slider with onInput', () => {
  const stock: TokenScale = { tokens: ['--f-0', '--f-1', '--f-2'], base: 10, rule: { kind: 'factors', factors: [1, 1.2, 1.8] } };

  it('previews a drag and commits it once, at its release', () => {
    const [onInput, onChange] = [vi.fn(), vi.fn()];
    renderWithIcons(<TokenPanel tokens={px('s', [8, 16, 32])} onChange={onChange} onInput={onInput} />);
    const at = rail(slider('s', '--s-1'), 5, 48);
    fireEvent.pointerDown(slider('s', '--s-1'), { ...at(16), button: 0 });
    fireEvent.pointerMove(document, at(18));
    fireEvent.pointerMove(document, at(20));
    expect(onInput.mock.calls).toEqual([[[{ name: '--s-1', value: '18px' }]], [[{ name: '--s-1', value: '20px' }]]]);
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(document, at(20));
    expect(onChange.mock.calls).toEqual([[[{ name: '--s-1', value: '20px' }]]]);
  });

  it('puts back an abandoned drag’s previews and commits nothing', () => {
    const [onInput, onChange, onCancel] = [vi.fn(), vi.fn(), vi.fn()];
    renderWithIcons(<TokenPanel tokens={px('s', [8, 16, 32])} onChange={onChange} onInput={onInput} onCancel={onCancel} />);
    const at = rail(slider('s', '--s-1'), 5, 48);
    fireEvent.pointerDown(slider('s', '--s-1'), { ...at(16), button: 0 });
    fireEvent.pointerMove(document, at(20));
    fireEvent.keyDown(slider('s', '--s-1'), { key: 'Escape' });
    fireEvent.pointerUp(document, at(20));
    expect(onInput.mock.calls.at(-1)).toEqual([[{ name: '--s-1', value: null }]]);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  describe.each([['onInput alone', true, false], ['onScaleInput alone', false, true]] as const)('given %s', (_, tokensToo, rulesToo) => {
    /** A scale whose factors round to nothing, as a field shows them, below 5px. */
    const coarse: TokenScale = { tokens: ['--c-0', '--c-1', '--c-2'], base: 100000, rule: { kind: 'factors', factors: [0.00004, 0.0002, 0.0004] } };
    function mount(scale: TokenScale, prefix: string, overridden = false) {
      const [onInput, onScaleInput, onChange, onScaleChange, onCancel] = [vi.fn(), vi.fn(), vi.fn(), vi.fn(), vi.fn()];
      function Host() {
        const [rule, setRule] = useState(scale);
        const [over, setOver] = useState<Overrides>({});
        const factors = rule.rule.kind === 'factors' ? rule.rule.factors : [];
        const tokens = px(prefix, factors.map((f) => Math.round(f * rule.base * 10) / 10)).map((t, i) => ({
          ...t, value: over[t.name] ?? (overridden && i === 0 ? '9px' : t.value), overridden: over[t.name] != null || (overridden && i === 0),
        }));
        return (
          <TokenPanel
            tokens={tokens} scales={{ [prefix]: rule }} onChange={onChange} onScaleChange={onScaleChange} onCancel={onCancel}
            onInput={tokensToo ? (changes) => { onInput(changes); setOver((was) => ({ ...was, ...byName(changes) })); } : undefined}
            onScaleInput={rulesToo ? (group, next) => { onScaleInput(group, next); setRule(next); } : undefined}
          />
        );
      }
      renderWithIcons(<Host />);
      return { onInput, onScaleInput, onChange, onScaleChange, onCancel };
    }

    it.each([['a rule', false], ['a step', true]] as const)('follows a drag of %s, puts it back on Escape, and commits it', (__, overridden) => {
      const calls = mount(stock, 'f', overridden);
      const [told, untold] = overridden ? [calls.onInput, calls.onScaleInput] : [calls.onScaleInput, calls.onInput];
      const thumb = () => slider('f', '--f-1');
      const at = rail(thumb(), 6, 27);
      const pull = () => {
        fireEvent.pointerDown(thumb(), { ...at(12), button: 0 });
        fireEvent.pointerMove(document, at(14));
        expect(thumb()).toHaveAttribute('aria-valuetext', '14px');
      };
      pull();
      fireEvent.keyDown(thumb(), { key: 'Escape' });
      fireEvent.pointerUp(document, at(14));
      expect(thumb()).toHaveAttribute('aria-valuetext', '12px');
      expect(calls.onCancel).toHaveBeenCalledTimes(1);
      pull();
      fireEvent.pointerUp(document, at(14));
      expect(overridden ? calls.onChange : calls.onScaleChange).toHaveBeenCalledTimes(1);
      expect(overridden ? calls.onScaleChange : calls.onChange).not.toHaveBeenCalled();
      expect(told.mock.calls.length > 0).toBe(overridden ? tokensToo : rulesToo);
      expect(untold).not.toHaveBeenCalled();
    });

    it('follows a drag of a factor through amounts whose factor a field would round to nothing', () => {
      const calls = mount(coarse, 'c');
      const thumb = () => slider('c', '--c-1');
      const at = rail(thumb(), 2, 60);
      fireEvent.pointerDown(thumb(), { ...at(20), button: 0 });
      const drag = (to: number, shown: number) => {
        fireEvent.pointerMove(document, at(to));
        expect(thumb()).toHaveAttribute('aria-valuetext', `${shown}px`);
      };
      for (const [to, shown] of [[11, 11], [3, 3], [11, 11], [4, 4]] as const) drag(to, shown);
      fireEvent.keyDown(thumb(), { key: 'Escape' });
      expect(thumb()).toHaveAttribute('aria-valuetext', '20px');
      expect(calls.onChange).not.toHaveBeenCalled();
      expect(calls.onScaleChange).not.toHaveBeenCalled();
    });
  });

  it('previews a factor drag’s rule and commits it once, at its release', () => {
    const [onScaleInput, onScaleChange, onChange] = [vi.fn(), vi.fn(), vi.fn()];
    const tokens = stock.tokens.map((name, i) => ({ name, type: 'dimension', group: 'f', value: `${10 * [1, 1.2, 1.8][i]!}px` }));
    renderWithIcons(<TokenPanel tokens={tokens} scales={{ f: stock }} onChange={onChange} onInput={() => {}} onScaleChange={onScaleChange} onScaleInput={onScaleInput} />);
    const at = rail(slider('f', '--f-1'), 6, 27);
    fireEvent.pointerDown(slider('f', '--f-1'), { ...at(12), button: 0 });
    fireEvent.pointerMove(document, at(14));
    expect(onScaleInput).toHaveBeenCalled();
    expect(onScaleChange).not.toHaveBeenCalled();
    fireEvent.pointerUp(document, at(14));
    expect(onScaleChange.mock.calls).toEqual([onScaleInput.mock.calls.at(-1)]);
    expect(onChange).not.toHaveBeenCalled();
  });
});
