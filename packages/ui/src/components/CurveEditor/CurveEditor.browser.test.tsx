import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { cssColorLiteral } from '@weasel-js/paint';
import { afterEach, describe, expect, test } from 'vitest';
import { CurveEditor, type FillSettings } from '@weasel-js/ui/components/CurveEditor';

afterEach(cleanup);

function fillOf(fill: FillSettings): string {
  const { container } = render(
    <CurveEditor value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]} onInput={() => {}} fill={fill} width={200} height={100} />,
  );
  return getComputedStyle(container.querySelector('[data-curve-element="fill"]')!).fill;
}

describe('CurveEditor fill', () => {
  test('paints the fill in the color it was given', () => {
    expect(fillOf({ side: 'below', color: cssColorLiteral('rgb(255, 99, 71)') })).toBe('rgb(255, 99, 71)');
  });

  test('falls back to the theme fill when no color is given', () => {
    const themed = fillOf({ side: 'below' });
    expect(themed).not.toBe('rgb(255, 99, 71)');
    expect(themed).not.toBe('none');
  });
});

describe('CurveEditor colors', () => {
  test('a --curve-line set on a layer recolors its anchors as well as its line', () => {
    const { container } = render(<CurveEditor value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }, { x: 1, y: 1 }]} onInput={() => {}} width={200} height={100} />);
    container.querySelector<SVGGElement>('[data-layer-id]')!.style.setProperty('--curve-line', 'rgb(255, 99, 71)');
    expect(getComputedStyle(container.querySelector('path[class]')!).stroke).toBe('rgb(255, 99, 71)');
    expect(getComputedStyle(container.querySelectorAll('[data-anchor-index]')[1]).stroke).toBe('rgb(255, 99, 71)');
  });
});

describe('CurveEditor cursors while held', () => {
  const cursorOf = (i: number): string => getComputedStyle(document.querySelectorAll('[data-anchor-index]')[i]).cursor;

  test('a disabled editor shows not-allowed on a pinned endpoint', () => {
    render(<CurveEditor value={[{ x: 0, y: 0 }, { x: 1, y: 1 }]} endpoints="pinned-both" disabled disabledReason="Locked" width={200} height={100} />);
    expect(cursorOf(0)).toBe('not-allowed');
  });

  test('a read-only editor shows the default cursor on a locked anchor', () => {
    render(<CurveEditor value={[{ x: 0, y: 0 }, { x: 0.5, y: 0.5, locked: true }, { x: 1, y: 1 }]} readOnly width={200} height={100} />);
    expect(cursorOf(1)).toBe('default');
  });
});
