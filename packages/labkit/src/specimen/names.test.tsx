import { fireEvent, screen } from '@testing-library/react';
import { renderWithIcons } from '@weasel-js/ui/testing/withIcons';
import { expect, it } from 'vitest';
import { Specimen } from './Specimen';

const FOCUSABLE =
  'button, input:not([type="hidden"]), select, textarea, a[href], [tabindex]:not([tabindex="-1"])';

// A cell's caption is plain text with no tie to its control, so each control carries a name of its own.
it('names every focusable control on the page', () => {
  renderWithIcons(<Specimen />);
  const controls = [...document.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (el) => !el.closest('[hidden], [inert], [aria-hidden="true"]'),
  );
  expect(controls.length).toBeGreaterThan(20);
  for (const el of controls) expect(el, el.outerHTML.slice(0, 160)).toHaveAccessibleName();
});

it("tells each slider's thumbs apart by name, and keeps the names through an edit", () => {
  renderWithIcons(<Specimen />);
  const names = new Map<HTMLElement, string>();
  const sliders = screen.getAllByRole('slider', {
    name: (name, el) => {
      names.set(el as HTMLElement, name);
      return true;
    },
  });
  const bySlider = new Map<Element | null, string[]>();
  for (const thumb of sliders) {
    const group = bySlider.get(thumb.parentElement) ?? [];
    group.push(names.get(thumb) ?? '');
    bySlider.set(thumb.parentElement, group);
  }
  for (const group of bySlider.values()) expect(new Set(group).size).toBe(group.length);
  expect(screen.getByRole('slider', { name: 'Range Minimum' })).toBeInTheDocument();
  expect(screen.getByRole('slider', { name: 'Pair Maximum' })).toBeInTheDocument();

  const low = screen.getByRole('slider', { name: 'Range Minimum' });
  fireEvent.keyDown(low, { key: 'ArrowRight' });
  expect(low).toHaveAttribute('aria-valuenow', '21');
  expect(low).toHaveAccessibleName('Range Minimum');
});

it('names the curve editors and starts each band name with the label it shows', () => {
  renderWithIcons(<Specimen />);
  expect(screen.getByLabelText('Curve')).toBeInTheDocument();
  expect(screen.getByLabelText('Points')).toBeInTheDocument();
  for (const label of ['Radial', 'Name plate']) {
    expect(screen.getByRole('button', { name: new RegExp(`^${label}`) })).toBeInTheDocument();
  }
});
