import { afterEach, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { UnitField } from './UnitField';

afterEach(cleanup);

it("names its steppers in the field's locale, with the field's name", () => {
  render(<UnitField value={1} onChange={() => {}} steppers locale="fr-FR" aria-label="Largeur" />);
  expect(screen.getByRole('button', { name: 'Augmenter Largeur' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Diminuer Largeur' })).toBeTruthy();
});

it('tells its decrement to decrease in Slovenian', () => {
  render(<UnitField value={1} onChange={() => {}} steppers locale="sl-SI" label="Širina" />);
  expect(screen.getByRole('button', { name: 'Povečajte Širina' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Zmanjšajte Širina' })).toBeTruthy();
});

it('names its steppers after a visible label', () => {
  render(<UnitField value={1} onChange={() => {}} steppers label="Width" />);
  expect(screen.getByRole('button', { name: 'Increase Width' })).toBeTruthy();
});

it('names its steppers as the input is named, by aria-labelledby over aria-label', () => {
  render(<><span id="w">Width</span><UnitField value={1} onChange={() => {}} steppers aria-labelledby="w" aria-label="Dimension" /></>);
  expect(screen.getByRole('spinbutton', { name: 'Width' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Increase Width' })).toBeTruthy();
});

it('names its steppers after a label outside it, and follows a change to that label', async () => {
  const field = <UnitField id="w" value={1} onChange={() => {}} steppers />;
  const { rerender } = render(<><label htmlFor="w">Width</label>{field}</>);
  expect(screen.getByRole('button', { name: 'Increase Width' })).toBeTruthy();
  rerender(<><label htmlFor="w">Height</label>{field}</>);
  expect(await screen.findByRole('button', { name: 'Increase Height' })).toBeTruthy();
});

it('names its steppers after a label wrapped around it, without their own glyphs', () => {
  render(<label>Width <UnitField value={1} onChange={() => {}} steppers /></label>);
  expect(screen.getByRole('button', { name: 'Increase Width' })).toBeTruthy();
});

it("puts a visible label where the locale's own wording puts the field's name", () => {
  render(<UnitField value={1} onChange={() => {}} steppers label="Breite" locale="de-DE" />);
  expect(screen.getByRole('button', { name: 'Breite erhöhen' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Breite verringern' })).toBeTruthy();
});

it.each([
  ['a visible label', { label: '幅' }],
  ['aria-label', { 'aria-label': '幅' }],
])('names its steppers in Japanese without a particle a space would cut off, named by %s', (_, naming) => {
  render(<UnitField value={1} onChange={() => {}} steppers locale="ja-JP" {...naming} />);
  expect(screen.getByRole('button', { name: '幅 拡大' })).toBeTruthy();
  expect(screen.getByRole('button', { name: '幅 縮小' })).toBeTruthy();
});
