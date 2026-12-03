import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { UnitField } from './UnitField';

afterEach(cleanup);

it("names its steppers in the field's locale, with the field's name", () => {
  render(<UnitField value={1} onChange={() => {}} steppers locale="fr-FR" aria-label="Largeur" />);
  expect(screen.getByRole('button', { name: 'Augmenter Largeur' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Diminuer Largeur' })).toBeTruthy();
});

it('names its steppers after a visible label', () => {
  render(<UnitField value={1} onChange={() => {}} steppers label="Width" />);
  expect(screen.getByRole('button', { name: 'Increase Width' })).toBeTruthy();
});
