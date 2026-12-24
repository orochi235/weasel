import '@weasel-js/theme/tokens.css';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { Slider } from '@weasel-js/ui/components/Slider';

afterEach(cleanup);

for (const dir of ['ltr', 'rtl'] as const) {
  test(`a painter's mark at a thumb's value lies under the thumb, ${dir}`, () => {
    const { container, getByTestId } = render(
      <div dir={dir} style={{ width: 300 }}>
        <Slider
          min={0} max={100} thumbs={[{ value: 20 }]} onInput={() => {}}
          renderTrack={(ctx) => <div data-testid="mark" style={{ position: 'absolute', width: 0, height: 4, left: ctx.fractionToPosition(ctx.valueToFraction(20)) }} />}
        />
      </div>,
    );
    const thumb = container.querySelector('[role="slider"]')!.getBoundingClientRect();
    expect(getByTestId('mark').getBoundingClientRect().left).toBeCloseTo(thumb.left + thumb.width / 2, 0);
  });
}
