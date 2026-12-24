import { describe, expect, it } from 'vitest';
import { parseSvg } from './parse';

const parse = (body: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);

describe('an <image> with a negative size', () => {
  it.each(['', ' transform="translate(5 0)"', ' transform="scale(-1 1)"'])('is dropped with a warning, under%s', (transform) => {
    const { nodes, warnings } = parse(`<image href="a.png" width="-20" height="10"${transform}/>`);
    expect(nodes).toEqual([]);
    expect(warnings.some((w) => w.includes('negative'))).toBe(true);
  });

  it('is dropped in the cropped form too', () => {
    const { nodes } = parse(
      '<g data-weasel-image="true" transform="translate(5 0)"><svg x="0" y="0" width="10" height="-4" viewBox="0 0 1 1">'
      + '<image href="a.png" x="0" y="0" width="1" height="1"/></svg></g>',
    );
    expect(nodes.filter((n) => n.kind === 'image')).toEqual([]);
  });
});

describe('the cropped image form', () => {
  const VIEWPORT = '<svg x="0" y="0" width="10" height="10" viewBox="0 0 0.5 1" preserveAspectRatio="none">'
    + '<image href="a.png" x="0" y="0" width="1" height="1" preserveAspectRatio="none"/></svg>';

  it('reads back as one image', () => {
    const { nodes } = parse(`<g data-weasel-image="true">${VIEWPORT}</g>`);
    expect(nodes).toMatchObject([{ kind: 'image', source: { width: 0.5 } }]);
  });

  it('reads as an ordinary group once artwork sits beside the viewport', () => {
    const { nodes } = parse(`<g data-weasel-image="true">${VIEWPORT}<rect width="4" height="4"/></g>`);
    expect(nodes).toHaveLength(1);
    expect(nodes[0].kind).toBe('group');
    expect(JSON.stringify(nodes[0])).toContain('"kind":"path"');
  });

  it('reads as an ordinary group once artwork sits beside the image in the viewport', () => {
    const { nodes } = parse(`<g data-weasel-image="true">${VIEWPORT.replace('</svg>', '<rect width="4" height="4"/></svg>')}</g>`);
    expect(JSON.stringify(nodes)).toContain('"kind":"path"');
  });

  it.each([
    ['display="none"', 'display="none"'],
    ['a stylesheet hiding it', 'class="gone"'],
    ['an opacity', 'opacity=".5"'],
    ['a shift', 'transform="translate(.25 0)"'],
  ])('reads as an ordinary group once the image inside carries %s', (_name, attr) => {
    const { nodes } = parse(`<style>.gone { visibility: hidden }</style><g data-weasel-image="true">${VIEWPORT.replace('<image ', `<image ${attr} `)}</g>`);
    expect(nodes.every((n) => n.kind !== 'image')).toBe(true);
  });

  it.each([['x', '.25'], ['y', '.25'], ['width', '.5'], ['height', '.5']])('reads as an ordinary group once the picture is given another %s', (name, value) => {
    const moved = VIEWPORT.replace(/<image [^>]*>/, (img) => img.replace(new RegExp(` ${name}="[^"]*"`), ` ${name}="${value}"`));
    expect(parse(`<g data-weasel-image="true">${moved}</g>`).nodes).toMatchObject([{ kind: 'group' }]);
  });

  it('still reads back as one image under the mirror the exporter writes', () => {
    const { nodes } = parse(`<g data-weasel-image="true">${VIEWPORT.replace('<image ', '<image transform="matrix(-1 0 0 1 0.5 0)" ')}</g>`);
    expect(nodes).toMatchObject([{ kind: 'image', flipX: true }]);
  });

  it('still reads back as one image beside a <title> or foreign metadata', () => {
    const { nodes } = parse(`<g data-weasel-image="true" xmlns:m="urn:x"><title>t</title>${VIEWPORT}<m:note/></g>`);
    expect(nodes).toMatchObject([{ kind: 'image' }]);
  });
});

describe('a cropped image under a clip of its own', () => {
  it('keeps the clip on the wrapping group', () => {
    const { nodes } = parse(
      '<clipPath id="k"><rect width="5" height="5"/></clipPath>'
      + '<g data-weasel-image="true" clip-path="url(#k)"><svg x="0" y="0" width="10" height="10" viewBox="0 0 0.5 1" preserveAspectRatio="none">'
      + '<image href="a.png" x="0" y="0" width="1" height="1" preserveAspectRatio="none"/></svg></g>',
    );
    expect(nodes).toHaveLength(1);
    expect(nodes[0]).toMatchObject({ kind: 'group', clip: expect.anything(), children: [{ kind: 'image' }] });
  });
});

describe('an <image> fit other than stretched', () => {
  it.each(['', ' preserveAspectRatio="xMidYMid meet"'])('warns that the box is taken literally, under%s', (par) => {
    const { nodes, warnings } = parse(`<image href="a.png" width="200" height="100"${par}/>`);
    expect(nodes).toMatchObject([{ kind: 'image', width: 200, height: 100 }]);
    expect(warnings).toEqual(['<image> preserveAspectRatio is not modeled; the box is taken literally']);
  });

  it('says nothing for preserveAspectRatio="none"', () => {
    expect(parse('<image href="a.png" width="200" height="100" preserveAspectRatio="none"/>').warnings).toEqual([]);
  });
});
