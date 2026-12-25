import { describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ColorField } from './ColorField';

const field = (props: { id?: string; 'aria-label'?: string } = {}) => (
  <ColorField value="#ff0000" alpha onChange={() => {}} onClear={() => {}} {...props} />
);
const swatch = () => document.querySelector<HTMLInputElement>('input[type="color"]')!;
const names = () => [
  document.querySelector('[role="button"]')!.getAttribute('aria-label'),
  screen.getByRole('slider').getAttribute('aria-label'),
];

describe('ColorField naming', () => {
  it('is named "Color" with no label', () => {
    render(field());
    expect(swatch()).toHaveAttribute('aria-label', 'Color');
    expect(names()).toEqual(['Clear Color', 'Opacity']);
  });

  it('takes its name from a label outside it, and names its other parts after it', () => {
    render(<><label htmlFor="fill">Fill</label>{field({ id: 'fill' })}</>);
    expect(swatch()).not.toHaveAttribute('aria-label');
    expect(screen.getByLabelText('Fill')).toBe(swatch());
    expect(names()).toEqual(['Clear Fill', 'Fill opacity']);
  });

  it('reads a label wrapped around it without the readout or its own parts', () => {
    render(<label>Stroke {field()}</label>);
    expect(swatch()).not.toHaveAttribute('aria-label');
    expect(names()).toEqual(['Clear Stroke', 'Stroke opacity']);
  });

  it("follows a label's text as it changes", async () => {
    const at = (text: string) => <><label htmlFor="fill">{text}</label>{field({ id: 'fill' })}</>;
    const { rerender } = render(at('Fill'));
    rerender(at('Line'));
    await waitFor(() => expect(names()).toEqual(['Clear Line', 'Line opacity']));
  });

  it('keeps an explicit aria-label over a label', () => {
    render(<><label htmlFor="fill">Fill</label>{field({ id: 'fill', 'aria-label': 'Paint' })}</>);
    expect(swatch()).toHaveAttribute('aria-label', 'Paint');
    expect(names()).toEqual(['Clear Paint', 'Paint opacity']);
  });
});
