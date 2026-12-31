import { laidOutPx } from './captureBaseline';
import { writeAll } from './captureMeasure';

const BUTTON = '::file-selector-button';

export function copyFileInput(el: Element, inert: Document): HTMLElement | undefined {
  if (!(el instanceof HTMLInputElement) || el.type !== 'file' || !el.files?.length) return;
  const out = inert.createElement('fg-file');
  for (const { namespaceURI, name, value } of el.attributes) out.setAttributeNS(namespaceURI, name, value);
  return out;
}

export function drawFileInput(el: HTMLInputElement, out: HTMLElement): HTMLInputElement {
  const style = getComputedStyle(el);
  const button = getComputedStyle(el, BUTTON);
  const files = el.files!;
  const control = out.ownerDocument.createElement('input');
  control.type = 'file';
  control.multiple = el.multiple;
  control.disabled = el.matches(':disabled');
  const label = out.ownerDocument.createElement('span');
  label.textContent = files.length === 1 ? files.item(0)!.name : `${files.length} files`;

  writeAll(out, {
    display: style.display === 'inline' ? 'inline-block' : style.display,
    position: style.position === 'static' ? 'relative' : out.style.position || style.position,
    width: laidOutPx(style.width),
    height: laidOutPx(style.height),
  });
  writeAll(control, {
    display: 'block',
    'box-sizing': 'border-box',
    width: '100%',
    height: '100%',
    'min-width': '0',
    margin: '0',
    border: '0',
    padding: '0',
    background: 'transparent',
    font: 'inherit',
    color: 'transparent',
    'color-scheme': 'inherit',
    'text-align': 'inherit',
  });

  const horizontal = style.writingMode === 'horizontal-tb';
  const blockStart = horizontal ? button.marginTop : style.writingMode.endsWith('-lr') ? button.marginLeft : button.marginRight;
  const buttonGap = horizontal ? [button.width, button.marginLeft, button.marginRight] : [button.height, button.marginTop, button.marginBottom];
  if (button.boxSizing !== 'border-box') {
    buttonGap.push(...(horizontal
      ? [button.paddingLeft, button.paddingRight, button.borderLeftWidth, button.borderRightWidth]
      : [button.paddingTop, button.paddingBottom, button.borderTopWidth, button.borderBottomWidth]));
  }
  const start = [style.paddingInlineStart, ...buttonGap].reduce((sum, size) => sum + (parseFloat(size) || 0), 0);
  writeAll(label, {
    position: 'absolute',
    'inset-inline-start': `${start}px`,
    'inset-inline-end': style.paddingInlineEnd,
    'inset-block-start': `calc(${style.paddingBlockStart} + ${blockStart})`,
    'line-height': horizontal ? button.height : button.width,
    overflow: 'hidden',
    'text-overflow': 'ellipsis',
    'white-space': 'nowrap',
  });
  out.replaceChildren(control, label);
  return control;
}

export function fileButtonColor(el: Element): string {
  return getComputedStyle(el, BUTTON).color;
}
