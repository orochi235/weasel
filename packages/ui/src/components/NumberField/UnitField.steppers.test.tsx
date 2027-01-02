import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { NumberField } from './NumberField';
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

describe('UnitField steppers named after native labels', () => {
  const name = (rx: RegExp | string) => screen.getByRole('button', { name: rx });

  it('names them after a label a sibling inserts later', async () => {
    function Later({ shown }: { shown: boolean }) {
      return shown ? <label htmlFor="later">Width</label> : null;
    }
    const field = <UnitField id="later" value={1} onChange={() => {}} steppers />;
    const { rerender } = render(<><Later shown={false} />{field}</>);
    expect(name('Increase')).toBeTruthy();
    rerender(<><Later shown />{field}</>);
    expect(await screen.findByRole('button', { name: 'Increase Width' })).toBeTruthy();
  });

  it('follows a label retargeted to the field through its for attribute', async () => {
    render(<><label htmlFor="elsewhere" data-testid="l">Width</label><UnitField id="here" value={1} onChange={() => {}} steppers /></>);
    expect(name('Increase')).toBeTruthy();
    act(() => screen.getByTestId('l').setAttribute('for', 'here'));
    expect(await screen.findByRole('button', { name: 'Increase Width' })).toBeTruthy();
  });

  it.each([
    ['outside the field', (inner: ReactNode) => <><label htmlFor="w">{inner}</label><UnitField id="w" value={1} onChange={() => {}} steppers /></>],
    ['wrapped around it', (inner: ReactNode) => <label>{inner}<UnitField value={1} onChange={() => {}} steppers /></label>],
  ])('leave out aria-hidden text and read an image by its alt, for a label %s', (_, labelled) => {
    render(labelled(<>Stroke <span aria-hidden="true">(internal)</span><img src="w.svg" alt="width" /></>));
    expect(name('Increase Stroke width')).toBeTruthy();
  });

  it('name a label outside the field by reference', () => {
    render(<><label htmlFor="w">Width</label><UnitField id="w" value={1} onChange={() => {}} steppers /></>);
    const label = screen.getByText('Width');
    expect(label.id).not.toBe('');
    expect(name('Increase Width').getAttribute('aria-labelledby')).toContain(label.id);
  });
});

it.each([
  <UnitField key="unit" value={1} onChange={() => {}} steppers aria-labelledby="heading" aria-label="Dimension" />,
  <NumberField key="number" defaultValue={1} aria-labelledby="heading" aria-label="Dimension" />,
])('follows a referenced stepper label as it comes and goes', async (field) => {
  render(field);
  expect(screen.getByRole('button', { name: 'Increase Dimension' })).toBeTruthy();
  const heading = document.createElement('span');
  heading.id = 'heading';
  heading.textContent = 'Width';
  document.body.appendChild(heading);
  try {
    expect(await screen.findByRole('button', { name: 'Increase Width' })).toBeTruthy();
  } finally {
    heading.remove();
  }
  expect(await screen.findByRole('button', { name: 'Increase Dimension' })).toBeTruthy();
});

it.each([
  <UnitField key="unit" value={1} onChange={() => {}} steppers aria-label="" />,
  <NumberField key="number" defaultValue={1} aria-label="" />,
])('uses a wrapping label when aria-label is empty', (field) => {
  render(<label>Width {field}</label>);
  expect(screen.getByRole('button', { name: 'Increase Width' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Decrease Width' })).toBeTruthy();
});
