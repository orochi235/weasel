import { expect, it, vi } from 'vitest';
import { subscribeImageReady } from '../images/imageCache';
import { imageLoadCount } from './imageLoadCount';

it('counts a load once, for a listener before its own too, and tells image readers of it', () => {
  const parent = document.body.appendChild(document.createElement('div'));
  const image = document.createElement('img');
  const seen: number[] = [];
  const read = () => seen.push(imageLoadCount(image));
  parent.addEventListener('load', read, { capture: true });
  image.addEventListener('load', read, { capture: true });
  expect(imageLoadCount(image)).toBe(0);
  image.addEventListener('load', read);
  parent.append(image);
  const ready = vi.fn();
  const stop = subscribeImageReady(ready);
  image.dispatchEvent(new Event('load'));
  expect(seen).toEqual([1, 1, 1]);
  expect(ready).toHaveBeenCalledTimes(1);
  image.dispatchEvent(new Event('load'));
  expect(imageLoadCount(image)).toBe(2);
  stop();
  parent.remove();
});
