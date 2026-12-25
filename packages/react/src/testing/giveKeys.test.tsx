import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { renderWithKeys } from './giveKeys';

afterEach(() => cleanup());

it('presses no canvas another render mounted when this one mounts none', () => {
  render(<canvas />);
  const pressed: EventTarget[] = [];
  const onDown = (e: Event) => pressed.push(e.target!);
  document.addEventListener('pointerdown', onDown, true);
  try {
    renderWithKeys(<div role="toolbar" />);
    expect(pressed).toEqual([]);
  } finally {
    document.removeEventListener('pointerdown', onDown, true);
  }
});

it('presses the canvas this render mounted, in its container or portaled out of it', () => {
  render(<canvas />);
  const pressed: EventTarget[] = [];
  const onDown = (e: Event) => pressed.push(e.target!);
  document.addEventListener('pointerdown', onDown, true);
  try {
    const own = renderWithKeys(<canvas data-own />);
    expect(pressed).toEqual([own.container.querySelector('canvas')]);
  } finally {
    document.removeEventListener('pointerdown', onDown, true);
  }
});
