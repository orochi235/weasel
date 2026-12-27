import { captureHost, storyBox } from '@weasel-js/forge/testing/shell';

/** A story host of `width × height` at the body's end, holding `html` as its content. The caller removes it. */
export function storyHost(html: string, width = 400, height = 200): HTMLElement {
  const host = document.createElement('div');
  host.className = 'fg-story';
  host.style.cssText = `position:relative;width:${width}px;height:${height}px;background:white`;
  host.innerHTML = `<div class="fg-story__scroll">${html}</div>`;
  document.body.append(host);
  return host;
}

export interface Picture {
  /** The picture's color at a point of `el`'s live box, `x` and `y` measured from its border box's corner. */
  at(el: Element, x: number, y: number): string;
}

/** `host`'s capture drawn as an export draws it: an SVG image, in which no script runs. */
export async function pictureOf(host: HTMLElement): Promise<Picture> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent((await captureHost(host)).markup)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0);
  const { shown } = storyBox(host);
  return {
    at(el, x, y) {
      const [box, from] = [el.getBoundingClientRect(), host.getBoundingClientRect()];
      const [r, g, b] = context.getImageData(Math.round(box.left - from.left + shown.x + x), Math.round(box.top - from.top + shown.y + y), 1, 1).data;
      return `${r},${g},${b}`;
    },
  };
}
