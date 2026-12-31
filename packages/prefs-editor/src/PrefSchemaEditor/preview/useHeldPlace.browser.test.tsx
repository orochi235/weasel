import '@weasel-js/theme/tokens.css';
import { cleanup, render, screen } from '@testing-library/react';
import { useRef, type CSSProperties } from 'react';
import { afterEach, expect, test } from 'vitest';
import s from '../PrefSchemaEditor.module.css';
import { useHeldPlace } from './useHeldPlace';

// Where a held form stands is flex layout, margins, and scrolling, none of which jsdom lays out.

afterEach(cleanup);

interface Shape {
  dir: 'ltr' | 'rtl';
  width: number;
  /** The dialog's own width, which the stage may shrink, or the bar's, which it may not. */
  dialog?: number;
  bar?: number;
  zoom?: number;
}

function Stage({ holding, dir, width, dialog, bar, zoom = 1 }: Shape & { holding: boolean }) {
  const stage = useRef<HTMLDivElement | null>(null);
  const { style, ...held } = useHeldPlace(stage, holding);
  return (
    <div dir={dir} style={{ display: 'flex', width, height: 300 }}>
      <div ref={stage} data-testid="stage" className={s.previewStage} {...held} style={{ '--preview-w': `${dialog}px`, '--preview-zoom': zoom, ...style } as CSSProperties}>
        <div data-testid="shown" className={bar === undefined ? s.previewDialog : s.previewBar}>
          <div style={{ width: bar, height: 80 }} />
        </div>
      </div>
    </div>
  );
}

const rect = () => {
  const { left, top, width, height } = screen.getByTestId('shown').getBoundingClientRect();
  return { left, top, width, height };
};

test.each<[string, Shape, number]>([
  ['a centered dialog', { dir: 'ltr', width: 600, dialog: 360 }, 0],
  ['a dialog wider than its stage', { dir: 'ltr', width: 400, dialog: 720 }, 0],
  ['a right-to-left dialog wider than its stage', { dir: 'rtl', width: 400, dialog: 720 }, 0],
  ['a centered right-to-left dialog', { dir: 'rtl', width: 600, dialog: 360 }, 0],
  ['an oversized form, scrolled', { dir: 'ltr', width: 400, bar: 700 }, 60],
  ['an oversized right-to-left form, scrolled', { dir: 'rtl', width: 400, bar: 700 }, -60],
  ['a magnified bar', { dir: 'ltr', width: 600, bar: 100, zoom: 2 }, 0],
])('%s stands still when a drag starts', (_, shape, scroll) => {
  const { rerender } = render(<Stage holding={false} {...shape} />);
  const stage = screen.getByTestId('stage');
  stage.scrollLeft = scroll;
  expect(stage.scrollLeft).toBe(scroll);
  const before = rect();
  rerender(<Stage holding {...shape} />);
  expect(stage).toHaveAttribute('data-held');
  expect(rect()).toEqual(before);
});
