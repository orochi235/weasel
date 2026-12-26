import { act, fireEvent, render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ID, createFirstScene } from './document';
import { BoxColorSlider } from './BoxColorSlider';
import { BOX_COLORS } from './edits';

it('says the swatch a drag is on with the faded fill\'s opacity, and the stored one again after a cancel', () => {
  const scene = createFirstScene();
  const data = scene.get(ID.start)!.data;
  if (data?.role !== 'box') throw new Error('Start is a box');
  scene.untracked(() => scene.update(ID.start, { data: { ...data, fill: { paint: { color: BOX_COLORS[0]!, opacity: 0.5 } } } }));
  const { container } = render(<BoxColorSlider scene={scene} id={ID.start} />);
  const thumb = container.querySelector<HTMLElement>('[role="slider"]')!;
  const rect = { x: 0, y: 0, width: 200, height: 24, top: 0, left: 0, right: 200, bottom: 24, toJSON: () => ({}) };
  thumb.parentElement!.getBoundingClientRect = () => rect;
  expect(thumb.getAttribute('aria-valuetext')).toBe(`${BOX_COLORS[0]} at 50% opacity`);
  fireEvent.pointerDown(thumb, { clientX: 0, clientY: 12, pointerId: 1, button: 0 });
  fireEvent.pointerMove(document, { clientX: 80, clientY: 12, pointerId: 1 });
  expect(thumb.getAttribute('aria-valuetext')).toBe(`${BOX_COLORS[2]} at 50% opacity`);
  act(() => { fireEvent.keyDown(thumb, { key: 'Escape' }); });
  expect(thumb.getAttribute('aria-valuetext')).toBe(`${BOX_COLORS[0]} at 50% opacity`);
});
