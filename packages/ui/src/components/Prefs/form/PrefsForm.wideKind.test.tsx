import { cleanup, render, screen } from '@testing-library/react';
import type { PrefGroup, PrefValueBase } from '@weasel-js/prefs';
import { afterEach, expect, it } from 'vitest';
import { PrefsForm, type LeafRenderer } from './PrefsForm';

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds { 'test-wide': PrefValueBase<'test-wide', undefined> }
}

afterEach(cleanup);

const schema: PrefGroup = {
  name: '',
  children: { when: { kind: 'test-wide', name: 'Shown if', description: '', default: undefined }, size: { kind: 'number', name: 'Size', description: '', default: 1 } },
};
const draw: LeafRenderer = () => <output>a condition</output>;
const slot = (text: string): Element => screen.getByText(text).closest('[data-pref-path]')!;

// The row's layout is the stylesheet's; here, only that a kind's ask reaches the slot that spans the pane.
it('marks the row of a kind whose renderer asks for the whole width as one that spans, and no other', () => {
  const { rerender } = render(<PrefsForm schema={schema} values={{}} onChange={() => {}} renderers={{ 'test-wide': draw }} />);
  expect(slot('a condition')).not.toHaveAttribute('data-wide');
  rerender(<PrefsForm schema={schema} values={{}} onChange={() => {}} renderers={{ 'test-wide': Object.assign<LeafRenderer, { wide: boolean }>(() => <output>a condition</output>, { wide: true }) }} />);
  expect(slot('a condition')).toHaveAttribute('data-wide');
  expect(slot('Size')).not.toHaveAttribute('data-wide');
});
