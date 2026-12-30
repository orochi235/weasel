import { expect, it, vi } from 'vitest';
import { imageLoadCount } from './imageLoadCount';

it('rechecks a complete shadow-tree image before its own load listener runs', async () => {
  const host = document.body.appendChild(document.createElement('div'));
  try {
    const root = host.attachShadow({ mode: 'open' });
    const image = root.appendChild(document.createElement('img'));
    let decoded!: () => void;
    vi.spyOn(image, 'decode').mockImplementation(() => new Promise<void>((resolve) => { decoded = resolve; }));
    const read = vi.fn(() => imageLoadCount(image));
    root.addEventListener('load', read, { capture: true });
    image.addEventListener('load', read, { capture: true });
    const before = imageLoadCount(image);
    image.setAttribute('src', '');
    image.dispatchEvent(new Event('load'));
    expect(read.mock.results.map(({ value }) => value)).toEqual([before + 1, before + 2]);
    const loaded = imageLoadCount(image);
    expect(imageLoadCount(image)).toBe(loaded);

    image.setAttribute('src', '');
    imageLoadCount(image);
    decoded();
    await Promise.resolve();
    const quiet = imageLoadCount(image);
    expect(imageLoadCount(image)).toBe(quiet);
  } finally {
    host.remove();
  }
});
