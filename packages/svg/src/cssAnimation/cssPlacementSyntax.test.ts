import { describe, expect, it } from 'vitest';
import { boundsOfPath } from '@weasel-js/geom';
import type { ClipSampledTrack } from '@weasel-js/animator';
import { parseSvg, type SvgPathNode } from '../index';
import { isPlacementInvalid } from './cssPlacementSyntax';

const invalid = (prop: string, values: string[]) => values.filter((v) => isPlacementInvalid(prop, v));

describe('isPlacementInvalid', () => {
  it('rejects a transform CSS does', () => {
    const bad = [
      'rotate()', 'rotate(bogus)', 'rotate(90)', 'rotate(10deg, 5px)', 'translateX(20)', 'translate(10px,)', 'translate(1px, 2px, 3px)', 'translate(1px 2px)',
      'translateX(10px), scale(2)', 'translateX(10px) none', 'scale(2px)', 'matrix(1, 0, 0, 1, 0)', 'matrix(1, 0, 0, 1, 0, 5px)', 'spin(1turn)',
      'translate3d(1px, 2px, 5%)', 'perspective(-1px)', 'rotate (10deg)', '10px', 'translateX(1zz)',
    ];
    expect(invalid('transform', bad)).toEqual(bad);
  });

  it('keeps one CSS takes, whether the import reads it or not', () => {
    expect(invalid('transform', [
      'none', 'INHERIT', 'translate(0, 10%) ROTATE(.25turn)scale(50%, 2)', 'skew(1rad)', 'matrix(1, 0, 0, 1, 5, -5e0)', 'translateX(calc(10px + 5%))', 'translate(2em, 1vw)',
      'rotateX(10deg) translateZ(3px) perspective(none)', 'rotate3d(1, 0, 0, 45deg)', 'var(--turn)', 'rotate(var(--a)) scale(var(--b, 2), junk)', 'rotate(10deg',
    ])).toEqual([]);
  });

  it('tells a length CSS takes for each geometry property from one it does not', () => {
    expect(invalid('x', ['30', '20 px', 'auto', 'bogus', '-3px', '0', '5%', '1cqw', 'calc(1px * 3)', 'var(--x)'])).toEqual(['30', '20 px', 'auto', 'bogus']);
    for (const prop of ['width', 'height', 'rx', 'ry']) expect(invalid(prop, ['-1px', '-5%', '7', '0', 'auto', '3em']), prop).toEqual(['-1px', '-5%', '7']);
    expect(invalid('width', ['min-content', 'fit-content(3px)', '-webkit-fill-available'])).toEqual([]);
    expect(invalid('r', ['-1px', 'auto', '4px'])).toEqual(['-1px', 'auto']);
    expect(invalid('d', ['M0 0', 'path()', 'path("M0 0" "L1 1")', 'path(bogus, "M0 0")', 'none', 'path("M0 0")', 'var(--d)', 'shape(from 0 0)'])).toEqual(['M0 0', 'path()', 'path("M0 0" "L1 1")', 'path(bogus, "M0 0")']);
    expect(isPlacementInvalid('x1', '30')).toBe(false);
  });
});

describe('isPlacementInvalid of a function in place of a number', () => {
  it('takes a calculation of the type the property does, and no other', () => {
    const bad = [
      'translateX(foo(10px))', 'translateX(calc(10px + 5))', 'translateX(calc(0))', 'rotate(calc(10px))', 'rotate(calc(1deg + 5%))', 'scale(calc(1 + 50%))', 'translateZ(calc(1px + 5%))',
      'matrix(calc(1px), 0, 0, 1, 0, 0)', 'translateX(clamp(1px, 2px))', 'translateX(calc(1px +2px))', 'translateX(calc(1px) 2px)', 'translateX(path("M0 0"))',
    ];
    expect(invalid('transform', bad)).toEqual(bad);
    expect(invalid('transform', [
      'translateX(calc((1em + 5%) * 2))', 'translate(MIN(5%, 10px), max(1vw, 2px))', 'rotate(clamp(0deg, 1turn / 3, 2rad))', 'scale(calc(50% * 2), calc(1 / 3))', 'perspective(calc(-1px))',
      'rotate(atan2(1em, 2px))', 'rotate(calc(10deg', 'translateX(calc(1px + var(--x)))', 'translateX(foo(var(--x)))',
    ])).toEqual([]);
    expect(invalid('width', ['calc(1px - 9px)', 'fit-content(5%)', 'calc-size(auto, size * 2)', 'fit-content(-1px)', 'calc(1deg)', 'foo(1px)'])).toEqual(['fit-content(-1px)', 'calc(1deg)', 'foo(1px)']);
    expect(invalid('d', ['circle(10px)', 'calc(1px)', 'shape(from 0 0) none', 'env(d)'])).toEqual(['circle(10px)', 'calc(1px)', 'shape(from 0 0) none']);
  });
});

describe('isPlacementInvalid of an origin', () => {
  it('takes one to three components, each keyword on its axis', () => {
    const bad = ['20 20', 'bogus', 'left right', 'top 10px', '10px left', '1px 2px 3%', '1px 2px 3px 4px', '1px, 2px'];
    expect(invalid('transform-origin', bad)).toEqual(bad);
    expect(invalid('transform-origin', ['0 0', 'top', 'bottom left', 'center center', '10px top 0', '25% calc(1px + 2px)', '2ch 0', 'var(--o)', 'inherit'])).toEqual([]);
    expect(invalid('transform-box', ['margin-box', 'fill-box', 'VIEW-BOX'])).toEqual(['margin-box']);
  });
});

const doc = (css: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><style>${css}</style>${body}</svg>`;

describe('a declaration of placement CSS rejects', () => {
  /** Where the one shape `body` draws lies. */
  const at = (css: string, body: string) => {
    const { x, y, width, height } = boundsOfPath((parseSvg(doc(css, body)).nodes[0] as SvgPathNode).path);
    return [x, y, width, height];
  };

  it('leaves the one under it standing, on the element', () => {
    expect(at('', '<rect x="5" width="10" height="10" style="x: 20px; x: 30"/>')).toEqual([20, 0, 10, 10]);
    expect(at('rect { width: 40px } #r { width: -3px }', '<rect id="r" width="10" height="10"/>')).toEqual([0, 0, 40, 10]);
    expect(at('#r { transform: rotate() }', '<rect id="r" width="10" height="10" transform="translate(30 0)"/>')).toEqual([30, 0, 10, 10]);
    expect(at('', '<rect width="10" height="10" transform="translate(30 0)" style="transform: translateX(10px), scale(2)"/>')).toEqual([30, 0, 10, 10]);
    expect(at('', '<rect width="10" height="10" transform="translate(30, 0), scale(2)"/>')).toEqual([30, 0, 20, 20]);
    expect(at('', '<path d="M0 0H5V5" style="d: path(\'M0 0H9V9\'); d: M0 0"/>')).toEqual([0, 0, 9, 9]);
  });

  it('leaves the one under it standing where a function is not one it takes, and moves by a calculation', () => {
    const moved = (transform: string) => at('', `<rect width="10" height="10" style="transform: translateX(20px); transform: ${transform}"/>`)[0];
    expect(moved('translateX(foo(10px))')).toBe(20);
    expect(moved('translateX(calc(10px * 3))')).toBe(30);
    expect(moved('translateX(calc(50% - 1em))')).toBe(34);
    expect(moved('matrix(1, 0, 0, 1, max(3, 5), 0)')).toBe(5);
    expect(at('', '<rect width="10" height="10" style="transform: scale(2); transform-origin: calc(5px + 5px) 0"/>')).toEqual([-10, 0, 20, 20]);
    expect(at('', '<path d="M0 0H5V5" style="d: path(\'M0 0H9V9\'); d: circle(10px)"/>')).toEqual([0, 0, 9, 9]);
  });

  it('leaves the origin or box under it standing, the attribute\'s bare numbers its own', () => {
    const turned = (style: string, attrs = '') => at('', `<rect x="20" y="20" width="10" height="10" ${attrs} style="transform: scale(2); ${style}"/>`);
    expect(turned('transform-origin: 20px 20px; transform-origin: 5 5')).toEqual([20, 20, 20, 20]);
    expect(turned('', 'transform-origin="20 20"')).toEqual([20, 20, 20, 20]);
    expect(turned('transform-origin: 50% 50%; transform-box: fill-box; transform-box: bogus')).toEqual([15, 15, 20, 20]);
  });

  it('is reported, and one only the import does not read still wins', () => {
    expect(parseSvg(doc('', '<rect width="9" height="9" style="x: 30"/>')).warnings).toEqual(['x: 30 is not a valid x; it is ignored, as CSS ignores it']);
    expect(at('', '<rect width="10" height="10" transform="translate(30 0)" style="transform: rotateX(10deg)"/>')).toEqual([0, 0, 10, 10]);
  });

  it('leaves the one under it standing, in a keyframe', () => {
    const values = (frames: string) => {
      const { clip } = parseSvg(doc(`@keyframes k { ${frames} } #r { animation: k 1s linear forwards }`, '<rect id="r" width="10" height="10"/>'));
      return (clip!.tracks[0] as ClipSampledTrack).keys.map((k) => (Array.isArray(k.value) ? k.value[2] : k.value));
    };
    expect(values('from { transform: rotate(0deg) } to { transform: rotate(90deg); transform: rotate(bogus) }')).toEqual([0, 90]);
    expect(values('from { transform: translateX(10px); transform: translateX(20) } to { transform: translateX(50px) }')).toEqual([10, 50]);
    expect(values('from { transform: translateX(10px); transform: translateX(foo(5px)) } to { transform: translateX(50px); transform: translateX(calc(20px * 2)) }')).toEqual([10, 40]);
    expect(values('from { width: 20px; width: 7 } to { width: 30px }')).toEqual([20, 30]);
  });
});
