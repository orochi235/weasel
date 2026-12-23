import { afterEach, describe, it, expect } from 'vitest';
import { labelOf, watchLabel } from './label';

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

afterEach(() => { document.body.replaceChildren(); });

describe('watchLabel', () => {
  it('hears an aria-label change on a canvas inside a shadow root', async () => {
    const host = document.body.appendChild(document.createElement('div'));
    const canvas = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('canvas'));
    let heard = 0;
    const stop = watchLabel(canvas, () => { heard++; });
    canvas.setAttribute('aria-label', 'Board');
    await settle();
    expect(heard).toBe(1);
    expect(labelOf(canvas, null)).toBe('Board');
    stop();
  });

  it('hears the canvas taken out of a labeled wrapper and put under another, and nothing that leaves its name be', async () => {
    const first = document.body.appendChild(document.createElement('section'));
    first.setAttribute('aria-label', 'First');
    const canvas = first.appendChild(document.createElement('canvas'));
    let heard = 0;
    const stop = watchLabel(canvas, () => { heard++; });
    document.body.appendChild(document.createElement('p')).setAttribute('aria-label', 'Elsewhere');
    await settle();
    expect(heard).toBe(0);
    canvas.remove();
    await settle();
    expect(heard).toBe(1);
    expect(labelOf(canvas, null)).toBe('');
    const second = document.body.appendChild(document.createElement('section'));
    second.setAttribute('aria-label', 'Second');
    second.appendChild(canvas);
    await settle();
    expect(heard).toBe(2);
    expect(labelOf(canvas, null)).toBe('Second');
    stop();
  });
});
