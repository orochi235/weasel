import { afterEach, describe, expect, it } from 'vitest';
import { isContainingBlock } from './containingBlock';

afterEach(() => {
  document.body.replaceChildren();
  document.documentElement.removeAttribute('style');
});

function styled(css: string): Element {
  const el = document.body.appendChild(document.createElement('div'));
  el.setAttribute('style', css);
  return el;
}

describe('isContainingBlock', () => {
  it.each([
    'transform: translateX(0)', 'translate: 10px', 'rotate: 5deg', 'scale: 2', 'perspective: 100px', 'filter: blur(1px)',
    'backdrop-filter: blur(1px)', 'offset-path: path("M 0 0 L 10 10")', 'transform-style: preserve-3d', 'contain: paint',
    'content-visibility: auto', 'will-change: opacity, filter', 'will-change: contain',
  ])('holds fixed and absolute boxes under %s', (css) => {
    expect(isContainingBlock(styled(css), 'fixed')).toBe(true);
    expect(isContainingBlock(styled(css), 'absolute')).toBe(true);
  });

  it.each([
    'color: red', 'transform: none', 'container-type: inline-size', 'content-visibility: visible', 'transform-style: flat',
    'will-change: transform-origin', 'will-change: auto', 'transform: scale(2); display: contents',
  ])('holds neither under %s', (css) => {
    expect(isContainingBlock(styled(css), 'fixed')).toBe(false);
    expect(isContainingBlock(styled(`${css}; position: static`), 'absolute')).toBe(false);
  });

  it('holds neither in an inline box under a transform, and both under a filter', () => {
    expect(isContainingBlock(styled('display: inline; transform: scale(2)'), 'fixed')).toBe(false);
    expect(isContainingBlock(styled('display: inline; filter: blur(1px)'), 'fixed')).toBe(true);
  });

  it('holds an absolute box and no fixed one where it is only positioned', () => {
    expect(isContainingBlock(styled('position: relative'), 'absolute')).toBe(true);
    expect(isContainingBlock(styled('position: relative'), 'fixed')).toBe(false);
    expect(isContainingBlock(styled('position: relative; display: contents'), 'absolute')).toBe(false);
  });

  it('holds no absolute box in an unstyled element, whose computed position may be empty', () => {
    expect(isContainingBlock(styled(''), 'absolute')).toBe(false);
    const empty = { position: '', display: 'block', getPropertyValue: () => '' } as unknown as CSSStyleDeclaration;
    expect(isContainingBlock(styled(''), 'absolute', empty)).toBe(false);
  });

  it('holds a box in flow wherever it draws one of its own', () => {
    expect(isContainingBlock(styled(''), 'static')).toBe(true);
    expect(isContainingBlock(styled('display: contents'), 'relative')).toBe(false);
  });

  it('holds no fixed box in a root with a filter, as the viewport still does', () => {
    const root = document.documentElement;
    root.style.filter = 'grayscale(1)';
    expect(isContainingBlock(root, 'fixed')).toBe(false);
    root.style.transform = 'scale(2)';
    expect(isContainingBlock(root, 'fixed')).toBe(true);
  });
});
