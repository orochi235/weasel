import { afterEach, describe, expect, it, vi } from 'vitest';
import { ownPadding } from './useInsets';

describe('ownPadding', () => {
  it("takes a side's inset out of its padding, even where the padding prop set that side, since the stylesheet adds the two", () => {
    const sheet = document.createElement('style');
    sheet.textContent = '.padded { padding: 4px 20px; }';
    document.head.appendChild(sheet);
    const el = document.createElement('span');
    el.className = 'padded';
    for (const side of ['top', 'right', 'bottom', 'left']) el.style.setProperty(`--badge-inset-${side}`, '3px');
    el.style.setProperty('--badge-pad-left', '17px');
    document.body.appendChild(el);
    expect(ownPadding(el)).toEqual({ top: 1, right: 17, bottom: 1, left: 17 });
    el.remove();
    sheet.remove();
  });

  it('takes no inset out of a side that plain padding in its own style covers, which the stylesheet cannot add to', () => {
    const el = document.createElement('span');
    el.style.setProperty('padding', '4px 20px');
    el.style.setProperty('padding-left', '9px');
    for (const side of ['top', 'right', 'bottom', 'left']) el.style.setProperty(`--badge-inset-${side}`, '3px');
    document.body.appendChild(el);
    expect(ownPadding(el)).toEqual({ top: 4, right: 20, bottom: 4, left: 9 });
    el.remove();
  });

  describe('with native logical padding, which lands on the sides the writing mode and direction give it', () => {
    afterEach(() => { vi.unstubAllGlobals(); });

    /** `ownPadding` of a badge whose own style holds `own`, laid out 5px on every side with 3px insets, in `mode` and `dir`. */
    function own(props: Record<string, string>, writingMode: string, direction: string) {
      vi.stubGlobal('getComputedStyle', () => ({
        writingMode, direction, paddingTop: '5px', paddingRight: '5px', paddingBottom: '5px', paddingLeft: '5px',
      }));
      const style = { getPropertyValue: (name: string) => (name.startsWith('--badge-inset-') ? '3px' : props[name] ?? '') };
      return ownPadding({ style } as unknown as HTMLElement);
    }

    it('in ltr, an unresolved inline padding covers left and right', () => {
      expect(own({ 'padding-inline': 'var(--x)' }, 'horizontal-tb', 'ltr')).toEqual({ top: 2, right: 5, bottom: 2, left: 5 });
    });

    it('in vertical-rl, it covers top and bottom, and a block-start longhand the right', () => {
      expect(own({ 'padding-inline': 'var(--x)' }, 'vertical-rl', 'ltr')).toEqual({ top: 5, right: 2, bottom: 5, left: 2 });
      expect(own({ 'padding-block-start': 'inherit' }, 'vertical-rl', 'ltr')).toEqual({ top: 2, right: 5, bottom: 2, left: 2 });
    });

    it('in rtl, an inline-start longhand covers the right; in sideways-lr, the bottom', () => {
      expect(own({ 'padding-inline-start': 'inherit' }, 'horizontal-tb', 'rtl')).toEqual({ top: 2, right: 5, bottom: 2, left: 2 });
      expect(own({ 'padding-inline-start': 'inherit' }, 'sideways-lr', 'ltr')).toEqual({ top: 2, right: 2, bottom: 5, left: 2 });
    });
  });
});
