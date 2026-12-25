import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Badge } from './Badge';
import { BADGE_SHAPES, badgeShapeComposition } from './catalog';

const SIDES = ['top', 'right', 'bottom', 'left'] as const;
const insetsOf = (el: Element) => SIDES.map((side) => (el as HTMLElement).style.getPropertyValue(`--badge-inset-${side}`));

describe("a composed shape's replay", () => {
  it('pads its label by the same insets as the named shape', () => {
    let replayed = 0;
    for (const shape of BADGE_SHAPES) {
      const composed = badgeShapeComposition(shape);
      if (!composed) continue;
      replayed++;
      const named = render(<Badge shape={shape}>label</Badge>);
      const replay = render(
        <Badge base={composed.base} baseParams={composed.baseParams as never} effects={composed.effects} insets={composed.insets}>label</Badge>,
      );
      expect(insetsOf(replay.container.firstElementChild!), shape).toEqual(insetsOf(named.container.firstElementChild!));
      named.unmount();
      replay.unmount();
    }
    expect(replayed).toBeGreaterThan(3);
  });

  it("keeps a base's own insets where no insets prop is given", () => {
    const { container } = render(<Badge base="chamfered-rect">label</Badge>);
    const { container: given } = render(<Badge base="chamfered-rect" insets={{ top: 3, right: 5, bottom: 7, left: 9 }}>label</Badge>);
    expect(insetsOf(given.firstElementChild!)).toEqual(['3px', '5px', '7px', '9px']);
    expect(insetsOf(container.firstElementChild!)).not.toEqual(['3px', '5px', '7px', '9px']);
  });
});
