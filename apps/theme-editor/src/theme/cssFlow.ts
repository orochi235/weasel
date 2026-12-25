/** The writing mode and direction an element lays out in, which decide what each flow-relative property is physically. */
export interface Flow {
  readonly writingMode: string;
  readonly direction: string;
}

export const HORIZONTAL_LTR: Flow = { writingMode: 'horizontal-tb', direction: 'ltr' };

type Side = 'top' | 'right' | 'bottom' | 'left';

/** The physical side each flow-relative side is in `flow`. */
function sidesOf({ writingMode, direction }: Flow): Record<'block-start' | 'block-end' | 'inline-start' | 'inline-end', Side> {
  const rtl = direction === 'rtl';
  if (writingMode.startsWith('vertical') || writingMode.startsWith('sideways')) {
    const lr = writingMode.endsWith('-lr');
    // sideways-lr runs its lines bottom to top; the other vertical modes top to bottom.
    const upward = writingMode === 'sideways-lr';
    const start: Side = upward !== rtl ? 'bottom' : 'top';
    return {
      'block-start': lr ? 'left' : 'right',
      'block-end': lr ? 'right' : 'left',
      'inline-start': start,
      'inline-end': start === 'top' ? 'bottom' : 'top',
    };
  }
  return { 'block-start': 'top', 'block-end': 'bottom', 'inline-start': rtl ? 'right' : 'left', 'inline-end': rtl ? 'left' : 'right' };
}

const isVertical = (flow: Flow) => flow.writingMode.startsWith('vertical') || flow.writingMode.startsWith('sideways');

const SIZE = /^(min-|max-|contain-intrinsic-)?(inline|block)-size$/;
const BOX_SIDE = /^(margin|padding|scroll-margin|scroll-padding|inset|overflow-clip-margin)-(block|inline)-(start|end)$/;
const BORDER_SIDE = /^border-(block|inline)-(start|end)-(width|style|color|clip)$/;
const CORNER = /^(border|corner)-(start|end)-(start|end)-(radius|shape)$/;
const AXIS = /^(overflow|overscroll-behavior|background-position|background-repeat)-(inline|block)$/;

/**
 * The physical longhand a flow-relative one sets on an element laid out in `flow`, so the two compete in one cascade:
 * `inline-size` is `width` in a horizontal mode, `padding-inline-start` is `padding-right` right to left. Any other
 * longhand is itself.
 */
export function physicalLonghand(prop: string, flow: Flow): string {
  const vertical = isVertical(flow);
  let m = SIZE.exec(prop);
  if (m) return `${m[1] ?? ''}${(m[2] === 'inline') !== vertical ? 'width' : 'height'}`;
  const sides = sidesOf(flow);
  m = BOX_SIDE.exec(prop);
  if (m) {
    const side = sides[`${m[2]}-${m[3]}` as keyof typeof sides];
    return m[1] === 'inset' ? side : `${m[1]}-${side}`;
  }
  m = BORDER_SIDE.exec(prop);
  if (m) return `border-${sides[`${m[1]}-${m[2]}` as keyof typeof sides]}-${m[3]}`;
  m = CORNER.exec(prop);
  if (m) {
    const a = sides[`block-${m[2]}` as keyof typeof sides];
    const b = sides[`inline-${m[3]}` as keyof typeof sides];
    const [y, x] = a === 'top' || a === 'bottom' ? [a, b] : [b, a];
    return `${m[1]}-${y}-${x}-${m[4]}`;
  }
  m = AXIS.exec(prop);
  if (m) return `${m[1]}-${(m[2] === 'inline') !== vertical ? 'x' : 'y'}`;
  return prop;
}

/** The flow `el` lays out in, by its computed style; horizontal left to right where nothing says otherwise. */
export function flowOf(el: Element): Flow {
  const style = el.ownerDocument.defaultView?.getComputedStyle?.(el);
  return { writingMode: style?.writingMode || HORIZONTAL_LTR.writingMode, direction: style?.direction || HORIZONTAL_LTR.direction };
}
