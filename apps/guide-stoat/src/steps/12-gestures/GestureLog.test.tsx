import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import type { SceneCanvasApi } from '@weasel-js/core';
import { GestureLog } from './GestureLog';

afterEach(cleanup);

function open() {
  const element = document.body.appendChild(document.createElement('div'));
  const canvas = { element, clientToWorld: (x: number, y: number) => [x, y] } as unknown as SceneCanvasApi;
  const view = render(<GestureLog canvas={canvas} />);
  const rows = () => [...view.getByRole('list', { name: 'Gestures' }).children];
  const match = (route: string) => fireEvent.change(view.getByRole('textbox', { name: 'Match route' }), { target: { value: route } });
  return { element, rows, match };
}

it('keeps two dead keys that read alike on rows of their own, each matched by its own physical key', () => {
  const { element, rows, match } = open();
  fireEvent.keyDown(element, { key: 'Dead', code: 'KeyE', altKey: true });
  fireEvent.keyDown(element, { key: 'Dead', code: 'KeyU', altKey: true });
  const [newer, older] = rows().map((row) => row.textContent);
  expect(rows()).toHaveLength(2);
  expect(newer).toBe(older);
  expect(newer).toMatch(/keyDown/);
  match('[*:*] keyDown(e) +alt');
  // Newest first: Option+U, then Option+E.
  expect(rows().map((row) => row.hasAttribute('data-match'))).toEqual([false, true]);
});

it('counts the same key again, and a wheel\'s turns, on one row', () => {
  const { element, rows } = open();
  fireEvent.keyDown(element, { key: 'Dead', code: 'KeyE', altKey: true });
  fireEvent.keyDown(element, { key: 'Dead', code: 'KeyE', altKey: true });
  fireEvent.wheel(element, { deltaY: 10 });
  fireEvent.wheel(element, { deltaY: 10 });
  const texts = rows().map((row) => row.textContent);
  expect(texts).toHaveLength(2);
  expect(texts[0]).toMatch(/wheel.* ×2$/);
  expect(texts[1]).toMatch(/keyDown.* ×2$/);
});
