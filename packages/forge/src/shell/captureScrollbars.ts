import { scrollbarsOf } from './captureControls';
import { FLAT } from './captureFlat';
import { writeAll } from './captureMeasure';

const px = (value: string) => parseFloat(value) || 0;

interface Track {
  left: number;
  top: number;
  length: number;
  breadth: number;
  content: number;
  offset: number;
  overflow: string;
  vertical: boolean;
  reverse: boolean;
}

function partPaint(style: CSSStyleDeclaration): Record<string, string> {
  const names = ['background-color', 'background-image', 'border-top', 'border-right', 'border-bottom', 'border-left', 'border-radius', 'box-shadow'];
  return Object.fromEntries(names.flatMap((name) => {
    const value = style.getPropertyValue(name);
    return value ? [[name, value]] : [];
  }));
}

function scrollbar(el: HTMLElement, layer: HTMLElement, track: Track, colors: readonly [string, string]): void {
  const { breadth, length, overflow, content, vertical, reverse, offset, left, top } = track;
  if (breadth <= 0 || length <= 0 || (overflow !== 'scroll' && !(overflow === 'auto' && content > length))) return;
  const trackStyle = getComputedStyle(el, '::-webkit-scrollbar-track');
  const barStyle = getComputedStyle(el, '::-webkit-scrollbar');
  const thumbStyle = getComputedStyle(el, '::-webkit-scrollbar-thumb');
  const authored = [trackStyle, barStyle, thumbStyle].some((style) => style.length > 0);
  const [thumbColor, trackColor] = colors;
  const size = (along: number) => vertical ? { width: `${breadth}px`, height: `${along}px` } : { width: `${along}px`, height: `${breadth}px` };
  const bar = layer.ownerDocument.createElement('fg-scroll-track');
  const thumb = layer.ownerDocument.createElement('fg-scroll-thumb');
  bar.setAttribute(FLAT, '');
  thumb.setAttribute(FLAT, '');
  const thumbLength = Math.min(length, Math.max(authored ? 0 : 18, length * length / Math.max(length, content)));
  const ratio = content > length ? Math.min(1, Math.max(0, Math.abs(offset) / (content - length))) : 0;
  const start = (reverse ? 1 - ratio : ratio) * (length - thumbLength);
  writeAll(bar, {
    ...size(length),
    ...(authored ? { ...partPaint(barStyle), ...partPaint(trackStyle) } : { background: trackColor }),
    position: 'absolute',
    'box-sizing': 'border-box',
    left: `${left}px`,
    top: `${top}px`,
  });
  writeAll(thumb, {
    ...size(thumbLength),
    ...(authored ? partPaint(thumbStyle) : { background: thumbColor, 'border-radius': `${breadth / 2}px` }),
    position: 'absolute',
    'box-sizing': 'border-box',
    left: vertical ? '0' : `${start}px`,
    top: vertical ? `${start}px` : '0',
  });
  bar.append(thumb);
  layer.append(bar);
}

function scrollbarCorner(el: HTMLElement, layer: HTMLElement, left: number, top: number, width: number, height: number, color: string): void {
  const style = getComputedStyle(el, '::-webkit-scrollbar-corner');
  const corner = layer.ownerDocument.createElement('fg-scroll-corner');
  corner.setAttribute(FLAT, '');
  writeAll(corner, {
    background: color,
    ...partPaint(style),
    position: 'absolute',
    'box-sizing': 'border-box',
    width: `${width}px`,
    height: `${height}px`,
    left: `${left}px`,
    top: `${top}px`,
  });
  layer.append(corner);
}

/** At zero, the logical start edge determines which way the scroll offset grows. */
function scrollReverses(style: CSSStyleDeclaration, vertical: boolean, offset: number): boolean {
  if (offset !== 0) return offset < 0;
  const mode = style.writingMode;
  const inline = vertical === (mode !== 'horizontal-tb');
  const rtl = style.direction === 'rtl';
  const reversed = inline ? rtl !== (mode === 'sideways-lr') : !vertical && mode.endsWith('-rl');
  const reverseFlex = style.display.includes('flex') && style.flexDirection === (inline ? 'row-reverse' : 'column-reverse');
  return reversed !== reverseFlex;
}

/** Paints the bars occupying space in the live scrollport and returns its start-side insets. */
export function keepScrollbars(el: HTMLElement, out: HTMLElement, style: CSSStyleDeclaration): { left: number; top: number } {
  const { across, down } = scrollbarsOf(el, style);
  const left = Math.max(0, Math.round(el.clientLeft - px(style.borderLeftWidth)));
  const top = Math.max(0, Math.round(el.clientTop - px(style.borderTopWidth)));
  if (!across && !down) return { left, top };
  const layer = out.ownerDocument.createElement('fg-scroll-bars');
  layer.setAttribute(FLAT, '');
  writeAll(layer, { display: 'block', position: 'relative', width: '0', height: '0', 'margin-left': '0', 'margin-right': 'auto', direction: 'ltr', 'pointer-events': 'none' });
  const [thumb = 'GrayText', track = 'Canvas'] = style.getPropertyValue('scrollbar-color').match(/[a-z]+\([^)]*\)|[^\s]+/gi)
    ?.filter((color) => color !== 'auto') ?? [];
  const bothEdges = style.getPropertyValue('scrollbar-gutter').includes('both-edges');
  const barOnLeft = left > 0 && (!bothEdges || style.direction === 'rtl');
  const width = el.clientWidth;
  const height = el.clientHeight;
  const verticalLeft = barOnLeft ? 0 : left + width;
  const verticalWidth = bothEdges && left > 0 && across > left ? across / 2 : across;
  const horizontalTop = top > 0 ? 0 : height;
  const { scrollTop, scrollLeft } = el;
  scrollbar(el, layer, {
    left: verticalLeft, top, length: height, breadth: verticalWidth,
    content: el.scrollHeight, offset: scrollTop, overflow: style.overflowY, vertical: true, reverse: scrollReverses(style, true, scrollTop),
  }, [thumb, track]);
  scrollbar(el, layer, {
    left, top: horizontalTop, length: width, breadth: down,
    content: el.scrollWidth, offset: scrollLeft, overflow: style.overflowX, vertical: false, reverse: scrollReverses(style, false, scrollLeft),
  }, [thumb, track]);
  if (layer.childElementCount === 2) scrollbarCorner(el, layer, verticalLeft, horizontalTop, verticalWidth, down, track);
  if (layer.hasChildNodes()) out.append(layer);
  return { left, top };
}
