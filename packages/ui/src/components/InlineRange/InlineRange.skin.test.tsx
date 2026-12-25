import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InlineRange } from './InlineRange';
import { PropertyField } from '../Properties/PropertyField';
import shared from './InlineRange.module.css';

// CSS modules are not processed in the `weasel-ui` vitest project, so these
// assert the contract — that the shared class is applied — not the pixels.
// The look is checked by screenshot.
describe('shared range skin', () => {
  it('InlineRange wears the shared range class', () => {
    const { container } = render(<InlineRange value={50} onChange={() => {}} />);
    const input = container.querySelector('input[type="range"]');
    expect(input).not.toBeNull();
    expect(input?.className.split(' ')).toContain(shared.range);
  });

  it('InlineRange keeps a caller className alongside it', () => {
    const { container } = render(
      <InlineRange value={50} className="mine" onChange={() => {}} />,
    );
    const cls = container.querySelector('input[type="range"]')?.className.split(' ') ?? [];
    expect(cls).toContain(shared.range);
    expect(cls).toContain('mine');
  });

  it('marks give each of their layers its own size, so the fill layer after them keeps its own', () => {
    const { container } = render(<InlineRange value={40} marks={[0.25, 0.5]} onChange={() => {}} />);
    const input = container.querySelector('input[type="range"]') as HTMLInputElement;
    expect(input.className.split(' ')).toEqual(expect.arrayContaining([shared.filled, shared.marks]));
    expect(input.style.getPropertyValue('--wzl-range-stop-size')).toBe('var(--wzl-range-mark-size, 1px 75%), var(--wzl-range-mark-size, 1px 75%)');
  });

  it('fill={false} keeps the skin and drops the filled paint', () => {
    const { container } = render(<InlineRange value={50} fill={false} onChange={() => {}} />);
    const input = container.querySelector('input[type="range"]') as HTMLInputElement;
    expect(input.className.split(' ')).toContain(shared.range);
    expect(input.className.split(' ')).not.toContain(shared.filled);
    expect(input.style.getPropertyValue('--slider-fill')).toBe('');
  });

  it('a slider field wears the shared range class, unfilled', () => {
    const { container } = render(
      <PropertyField
        kind="number"
        control="slider"
        label="Bevel"
        value={5}
        min={0}
        max={10}
        step={1}
        onChange={() => {}}
      />,
    );
    const cls = container.querySelector('input[type="range"]')?.className.split(' ') ?? [];
    expect(cls).toContain(shared.range);
    expect(cls).not.toContain(shared.filled);
  });

  it('a color field\'s alpha wears the shared range, filled', () => {
    const { container } = render(
      <PropertyField
        kind="color"
        label="Fill"
        value="#3b82f6"
        alpha={1}
        onChange={() => {}}
        onAlphaChange={() => {}}
      />,
    );
    const cls = container.querySelector('input[type="range"]')?.className.split(' ') ?? [];
    expect(cls).toContain(shared.range);
    expect(cls).toContain(shared.filled);
  });

  it('a disabled alpha track stays disabled on the input', () => {
    // The inert treatment is keyed off :disabled in OpacityRange's module, so the
    // prop has to keep reaching the element and not only the row's class.
    const { container } = render(
      <PropertyField
        kind="color"
        label="Fill"
        value="#3b82f6"
        alpha={1}
        alphaDisabled
        onChange={() => {}}
        onAlphaChange={() => {}}
      />,
    );
    expect(container.querySelector('input[type="range"]')).toBeDisabled();
  });
});
