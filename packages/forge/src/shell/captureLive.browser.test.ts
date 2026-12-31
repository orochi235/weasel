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
    '<style>input[type=checkbox]{appearance:auto;accent-color:rgb(200, 0, 0);box-sizing:border-box;width:20px;height:20px;margin:5px;padding:4px;background:lime}</style>' +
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

test('a scrolled textarea clips text to its client area with both scrollbar gutters', async () => {
  const host = hostOf('<style>textarea::-webkit-scrollbar{width:18px;height:18px}</style>' +
    '<textarea wrap="off" style="display:block;resize:none;overflow:scroll;width:120px;height:57px;font:20px/20px monospace;padding:0;border:0;color:red;background:white"></textarea>');
  const field = host.querySelector('textarea')!;
  field.value = Array.from({ length: 10 }, () => '█'.repeat(30)).join('\n');
  field.scrollLeft = 20;
  field.scrollTop = 20;
  const picture = await pictureOf(host);
  expect(picture.at(field, 5, 10)).toBe('255,0,0');
  if (field.clientWidth < field.offsetWidth) {
    expect([field.clientWidth, field.clientHeight]).toEqual([102, 39]);
    expect([picture.at(field, 5, 46), picture.at(field, 110, 10)]).toEqual(['255,255,255', '255,255,255']);
  }
});

test('hidden stable gutters keep the live width of a flattened box and a scrolled textarea', async () => {
  const { host, scope } = lightAndShadow[1][1]('<style>.stable{display:block;overflow:hidden;scrollbar-gutter:stable both-edges;' +
    'box-sizing:content-box;width:120px;height:40px;padding:0;border:0}.stable::-webkit-scrollbar{width:16px}</style>' +
    '<div class="stable" style="background:lime"></div><textarea class="stable" style="resize:none;color:red;background:white;font:20px/20px monospace"></textarea>');
  const box = scope.querySelector<HTMLElement>('.stable')!;
  const field = scope.querySelector('textarea')!;
  field.value = '█'.repeat(80);
  field.scrollTop = 20;
  const picture = await pictureOf(host);
  const edge = field.clientLeft;
  expect([picture.at(box, box.offsetWidth - 2, 5), picture.at(field, edge - 2, 10), picture.at(field, edge + 5, 10)])
    .toEqual(['0,255,0', '255,255,255', '255,0,0']);
});

test('a mixed content-box checkbox keeps its padding and the next inline box in place', async () => {
  const host = hostOf('<input type="checkbox" style="vertical-align:top;margin:0;box-sizing:content-box;width:20px;height:20px;padding:4px">' +
    '<i style="display:inline-block;vertical-align:top;width:10px;height:10px;background:lime"></i>');
  const input = host.querySelector('input')!;
  input.indeterminate = true;
  const width = input.offsetWidth;
  const picture = await pictureOf(host);
  expect(picture.at(host, width - 2, 5)).not.toBe('0,255,0');
  expect(picture.at(host.querySelector('i')!, 8, 5)).toBe('0,255,0');
});

test('a file input capture shows its selection within the space beside the native button', async () => {
  const host = hostOf('<style>input.sized::file-selector-button{width:80px;margin-inline-end:6px}</style>' +
    '<input class="sized" type="file"><input class="sized" type="file" multiple><input class="sized" type="file" dir="rtl"><input type="file">');
  const [single, multiple, rtl, empty] = host.querySelectorAll('input');
  for (const [input, names] of [
    [single, ['report.txt']],
    [multiple, ['one.txt', 'two.txt']],
    [rtl, ['אבג'.repeat(80) + '.txt']],
  ] as const) {
    const files = new DataTransfer();
    for (const name of names) files.items.add(new File(['content'], name));
    input!.files = files.files;
  }
  expect(getComputedStyle(empty!, '::file-selector-button').width).toMatch(/^\d+(?:\.\d+)?px$/);
  const markup = (await captureHost(host)).markup;
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const labels = Array.from(doc.querySelectorAll('fg-file > span'));
  expect(labels.map((label) => label.textContent)).toEqual(['report.txt', '2 files', 'אבג'.repeat(80) + '.txt']);
  expect(labels[2]?.parentElement?.getAttribute('dir')).toBe('rtl');
  for (const label of labels) {
    const style = document.createElement('span').style;
    style.cssText = label.getAttribute('style') ?? '';
    expect(style.insetInlineStart).toBe('86px');
    expect(style.textOverflow).toBe('ellipsis');
  }
  expect(doc.querySelectorAll('input[type=file]')).toHaveLength(4);
});

test('a vertical file input places its filename after the button on the inline axis', async () => {
  const host = hostOf(`<style>
    input { writing-mode: vertical-rl; padding: 0 }
    input::file-selector-button { box-sizing: border-box; width: 22px; height: 57px; margin: 0 }
  </style><input type="file">`);
  const files = new DataTransfer();
  files.items.add(new File(['content'], 'report.txt'));
  host.querySelector('input')!.files = files.files;
  const doc = new DOMParser().parseFromString((await captureHost(host)).markup, 'image/svg+xml');
  const style = document.createElement('span').style;
  style.cssText = doc.querySelector('fg-file > span')!.getAttribute('style')!;
  expect(style.insetInlineStart).toBe('57px');
  expect(style.lineHeight).toBe('22px');
});

test.each([
  ['ltr', 'start', 'search'],
  ['rtl', 'start', 'search'],
  ['ltr', 'center', 'number'],
])('a scrolled %s %s field keeps its native %s control', async (direction, align, type) => {
  const host = hostOf(`<style>
    input::-webkit-search-cancel-button, input::-webkit-inner-spin-button { opacity: 1 }
  </style><input type="${type}" style="width:60px;direction:${direction};text-align:${align};text-indent:6px">`);
  const input = host.querySelector('input')!;
  input.value = type === 'number' ? '1234567890'.repeat(8) : 'search term '.repeat(8);
  input.focus();
  input.scrollLeft = direction === 'rtl' ? -24 : 24;
  expect(Math.abs(input.scrollLeft)).toBeGreaterThan(0);
  const doc = new DOMParser().parseFromString((await captureHost(host)).markup, 'image/svg+xml');
  const copy = doc.querySelector('input')!;
  expect(copy.getAttribute('type')).toBe(type);
  expect(copy.getAttribute('style')).toContain('text-indent: calc(');
});
