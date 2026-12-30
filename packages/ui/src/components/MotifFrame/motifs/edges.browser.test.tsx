import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { cssColorLiteral } from '@weasel-js/paint';
import type { CSSProperties } from 'react';
import { afterEach, expect, it } from 'vitest';
import { MotifFrame, sheet, stereo, tab, well } from '@weasel-js/ui/components/MotifFrame';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';

// Which side an edge lands on under a writing direction is a cascade question only a browser answers.

afterEach(cleanup);

const group = (name: string) => screen.getByRole('group', { name });

it('draws a tinted rule frame’s edge at the start of the line, in either direction', () => {
  render(
    <>
      <div dir="ltr">
        <MotifFrame title="Ltr" tint={cssColorLiteral('rgb(200, 0, 0)')}>
          x
        </MotifFrame>
      </div>
      <div dir="rtl">
        <MotifFrame title="Rtl" tint={cssColorLiteral('rgb(200, 0, 0)')}>
          x
        </MotifFrame>
      </div>
    </>,
  );
  expect(getComputedStyle(group('Ltr')).borderLeftWidth).toBe('4px');
  expect(getComputedStyle(group('Rtl')).borderRightWidth).toBe('4px');
  expect(getComputedStyle(group('Rtl')).borderLeftWidth).not.toBe('4px');
});

it('blurs behind a panel given a blur, but not behind a sheet frame inside it', () => {
  render(
    <div style={{ '--wzl-panel-blur': '3px', '--wzl-panel-title-inset': '0 7px' } as CSSProperties}>
      <PropertyPanel title="Blurred">
        <MotifFrame title="Plain" motif={sheet()}>
          x
        </MotifFrame>
      </PropertyPanel>
    </div>,
  );
  expect(getComputedStyle(group('Blurred'), '::before').backdropFilter).toBe('blur(3px)');
  expect(getComputedStyle(group('Plain'), '::before').backdropFilter).toBe('none');
  expect(getComputedStyle(screen.getByRole('heading', { name: 'Plain' })).paddingInlineStart).toBe('0px');
});

it.each(['0px', '3px'])('leaves a fixed child of a panel blurred %s placed against the viewport', (blur) => {
  render(
    <div style={{ '--wzl-panel-blur': blur, margin: 40 } as CSSProperties}>
      <PropertyPanel title="Overlay">
        <div data-testid="fixed" style={{ position: 'fixed', top: 0, left: 0, width: 10, height: 10, zIndex: 100 }} />
      </PropertyPanel>
      <div style={{ position: 'fixed', inset: '0 auto auto 0', width: 10, height: 10, zIndex: 1 }} />
    </div>,
  );
  expect(document.elementFromPoint(5, 5)).toBe(screen.getByTestId('fixed'));
  const panel = group('Overlay').getBoundingClientRect();
  expect(panel.top).toBeGreaterThan(20);
  const fixed = screen.getByTestId('fixed').getBoundingClientRect();
  expect(fixed.top).toBe(0);
  expect(fixed.left).toBe(0);
});

it.each(['solid', 'none'])('blurs a panel out to its border edge with border style %s', (borderStyle) => {
  render(
    <div style={{ '--wzl-panel-blur': '3px', '--wzl-panel-border-width': '4px', '--wzl-panel-border-style': borderStyle } as CSSProperties}>
      <PropertyPanel title="Edge">x</PropertyPanel>
    </div>,
  );
  const edge = group('Edge');
  const style = getComputedStyle(edge, '::before');
  expect(style.top).toBe('0px');
  expect(style.bottom).toBe('0px');
  expect(style.left).toBe('0px');
  expect(style.right).toBe('0px');
});

it('sets a well’s title as a label without setting the titles of wells inside it', () => {
  render(
    <MotifFrame title="Outer" motif={well({ label: 'wider' })}>
      <MotifFrame title="Inner" motif={well()}>
        x
      </MotifFrame>
    </MotifFrame>,
  );
  expect(getComputedStyle(screen.getByText('Outer')).textTransform).toBe('uppercase');
  expect(getComputedStyle(screen.getByText('Inner')).textTransform).toBe('none');
});

it.each(['left', 'right'] as const)('runs a %s stereo bar along that edge, with the body’s extra room beside it, under rtl', (side) => {
  render(
    <div dir="rtl" style={{ width: 240 }}>
      <MotifFrame title="Jacks" motif={stereo({ side })}>
        <div style={{ height: 40 }} />
      </MotifFrame>
    </div>,
  );
  const frame = group('Jacks');
  const bar = document.getElementById(frame.getAttribute('aria-labelledby')!)!.parentElement!;
  const body = frame.lastElementChild as HTMLElement;
  const [barBox, bodyBox] = [bar.getBoundingClientRect(), body.getBoundingClientRect()];
  if (side === 'left') expect(barBox.right).toBeLessThanOrEqual(bodyBox.left + 1);
  else expect(barBox.left).toBeGreaterThanOrEqual(bodyBox.right - 1);
  const inset = getComputedStyle(body)[side === 'left' ? 'borderLeftWidth' : 'borderRightWidth'];
  expect(parseFloat(inset)).toBeGreaterThan(0);
});

it('runs a tab flush with the box edge whose corner it squares', () => {
  render(
    <>
      <MotifFrame title="Start" motif={tab()}>
        x
      </MotifFrame>
      <MotifFrame title="End" motif={tab({ align: 'end' })}>
        x
      </MotifFrame>
    </>,
  );
  const rects = (name: string) => {
    const root = group(name);
    return { tab: screen.getByText(name).parentElement!.getBoundingClientRect(), box: root.lastElementChild!.getBoundingClientRect() };
  };
  const start = rects('Start');
  expect(start.tab.left).toBeCloseTo(start.box.left, 0);
  const end = rects('End');
  expect(end.tab.right).toBeCloseTo(end.box.right, 0);
});

it.each([
  ['ltr', 'bottom'],
  ['rtl', 'top'],
] as const)('sets a start-aligned title at the %s reading start of a left stereo bar: its %s', (dir, end) => {
  render(
    <div dir={dir}>
      <MotifFrame title="Jacks" motif={stereo({ side: 'left', labelAlign: 'start' })}>
        <div style={{ height: 200 }} />
      </MotifFrame>
    </div>,
  );
  const label = screen.getByText('Jacks').getBoundingClientRect();
  const frame = group('Jacks').getBoundingClientRect();
  const [near, far] = end === 'top' ? [label.top - frame.top, frame.bottom - label.bottom] : [frame.bottom - label.bottom, label.top - frame.top];
  expect(near).toBeLessThan(far);
});
