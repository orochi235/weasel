import { afterEach, expect, test } from 'vitest';
import { captureHost } from '@weasel-js/forge/testing/shell';
import { pictureOf, storyHost } from './capturePicture.fixture';

const added: HTMLElement[] = [];
afterEach(() => {
  for (const el of added.splice(0)) el.remove();
});
function hostOf(html: string): HTMLElement {
  const host = storyHost(html);
  added.push(host);
  return host;
}

/** `html` in the story, and again in a shadow root in it, where its styles are restated. */
const lightAndShadow = [
  ['the document', (html: string) => {
    const host = hostOf(html);
    return { host, scope: host as ParentNode };
  }],
  ['a shadow root', (html: string) => {
    const host = hostOf('<x-shadow></x-shadow>');
    const scope = host.querySelector('x-shadow')!.attachShadow({ mode: 'open' });
    scope.innerHTML = html;
    return { host, scope: scope as ParentNode };
  }],
] as const;

test.each(lightAndShadow)('a mixed checkbox in %s keeps the platform\'s look under an appearance rule, enabled or disabled', async (_, mount) => {
  const { host, scope } = mount(
    '<style>input[type=checkbox]{appearance:auto;accent-color:rgb(200, 0, 0);width:20px;height:20px;margin:5px;padding:4px;background:lime}</style>' +
      '<input type="checkbox"><fieldset disabled style="display:inline;border:0;padding:0;margin:0"><input type="checkbox"></fieldset>',
  );
  const [on, off] = Array.from(scope.querySelectorAll('input')) as [HTMLInputElement, HTMLInputElement];
  on.indeterminate = off.indeterminate = true;
  const picture = await pictureOf(host);
  expect([picture.at(on, 10, 10), picture.at(on, 10, 4), picture.at(on, 2, 10)]).toEqual(['255,255,255', '200,0,0', '200,0,0']);
  const [r, g, b] = picture.at(off, 10, 4).split(',').map(Number) as [number, number, number];
  expect(r === g && g === b && r > 150 && r < 245, `${r},${g},${b}`).toBe(true);
});

test("text in its own color and size is pictured in them, not in what the story's parent computes", async () => {
  const parent = document.createElement('div');
  parent.style.cssText = 'color:rgb(0, 0, 255);font:10px/1.5 monospace';
  document.body.append(parent);
  added.push(parent);
  const host = hostOf(
    '<p style="margin:0;color:rgb(255, 0, 0);font-size:20px">\u2588<br>\u2588</p><i style="display:block;width:10px;height:10px;background:rgb(0, 255, 0)"></i>',
  );
  parent.append(host);
  const [text, after] = [host.querySelector('p')!, host.querySelector('i')!];
  expect(text.offsetHeight).toBe(60);
  const picture = await pictureOf(host);
  expect(picture.at(text, 5, 15)).toBe('255,0,0');
  expect(picture.at(after, 5, 5)).toBe('0,255,0');
});

/** Rows of solid blocks, each with an empty row after it. */
const ROWS = Array.from({ length: 6 }, () => '\u2588\u2588\u2588\n \n').join('');

test.each(lightAndShadow)('text controls scrolled in %s are pictured where they were scrolled to', async (_, mount) => {
  const { host, scope } = mount(
    '<style>.t{font:20px/20px monospace;color:red;background:white;border:0;padding:0;margin:0;width:120px;vertical-align:top;resize:none}</style>' +
      '<textarea class="t" style="height:40px"></textarea><input class="t" style="height:20px"><input class="t" type="password" style="height:20px">',
  );
  const [lines, field, secret] = Array.from(scope.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('.t')) as [
    HTMLTextAreaElement,
    HTMLInputElement,
    HTMLInputElement,
  ];
  lines.value = ROWS;
  field.value = `${'\u2588'.repeat(20)}${' '.repeat(20)}`;
  secret.value = 'hidden-secret-hidden-secret';
  const filled = (picture: Awaited<ReturnType<typeof pictureOf>>, el: Element, x: number, y: number) => picture.at(el, x, y) === '255,0,0';

  const still = await pictureOf(host);
  expect([filled(still, lines, 5, 10), filled(still, lines, 5, 30)]).toEqual([true, false]);
  expect(filled(still, field, 5, 10)).toBe(true);

  // One row down, and past the blocks into the spaces after them.
  lines.scrollTop = 20;
  field.scrollLeft = 250;
  secret.scrollLeft = 60;
  const moved = await pictureOf(host);
  expect([filled(moved, lines, 5, 10), filled(moved, lines, 5, 30)]).toEqual([false, true]);
  expect(filled(moved, field, 5, 10)).toBe(false);
  expect((await captureHost(host)).markup).not.toContain('hidden-secret');
});
