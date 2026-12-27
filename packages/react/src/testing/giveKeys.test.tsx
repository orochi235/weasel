import { cleanup, render } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { renderWithKeys } from './giveKeys';

/** What each press reached, inside shadow roots too. */
let pressed: EventTarget[] = [];
const onDown = (e: Event) => pressed.push(e.composedPath()[0]!);

beforeEach(() => {
  pressed = [];
  window.addEventListener('pointerdown', onDown, true);
});
afterEach(() => {
  window.removeEventListener('pointerdown', onDown, true);
  cleanup();
  document.body.replaceChildren();
});

it('presses no canvas another render mounted when this one mounts none', () => {
  render(<canvas />);
  renderWithKeys(<div role="toolbar" />);
  expect(pressed).toEqual([]);
});

it('presses the canvas this render mounted in its container, not one portaled ahead of it', () => {
  render(<canvas />);
  const portal = document.body.insertBefore(document.createElement('div'), document.body.firstChild);
  const own = renderWithKeys(<>{createPortal(<canvas />, portal)}<canvas /></>);
  expect(pressed).toEqual([own.container.querySelector('canvas')]);
});

it('presses the canvas a render adds to a container that keeps one, and none when it adds none', () => {
  const container = document.body.appendChild(document.createElement('div'));
  const view = (added: boolean) => <><canvas key="kept" />{added && <canvas key="added" data-added />}</>;
  render(view(false), { container });
  renderWithKeys(view(true), { container });
  expect(pressed).toEqual([container.querySelector('[data-added]')]);
  renderWithKeys(view(true), { container });
  expect(pressed).toHaveLength(1);
});

it('presses a canvas portaled into an open shadow root', () => {
  const shadow = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'open' });
  renderWithKeys(<>{createPortal(<canvas />, shadow)}</>);
  expect(pressed).toEqual([shadow.querySelector('canvas')]);
});
