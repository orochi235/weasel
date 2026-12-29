import { FLAT } from './captureFlat';

/** Input types whose text no field type draws another way. A password's is never written, so a scrolled one stays blank. */
const TEXT_TYPES = new Set(['text', 'search', 'url', 'tel', 'email', 'number']);

const EDGES = ['top', 'right', 'bottom', 'left'];

type TextControl = HTMLInputElement | HTMLTextAreaElement;

/** Whether `el` is a text control scrolled off its start, which no markup or style can ask of a real one. */
export function isScrolledControl(el: Element): el is TextControl {
  const text = el.localName === 'textarea' || (el.localName === 'input' && TEXT_TYPES.has((el as HTMLInputElement).type));
  return text && (el.scrollLeft !== 0 || el.scrollTop !== 0);
}

/** An empty box for `el`'s copy, with the attributes the story's rules select on, for its caller to restate `el`'s style on. */
export function controlStandIn(el: TextControl): HTMLElement {
  const box = el.ownerDocument.createElement('fg-control');
  for (const { name, value } of Array.from(el.attributes)) {
    if (name !== 'value' && name !== 'style') box.setAttribute(name, value);
  }
  return box;
}

/** How much of `el`'s padding box its scrollbars take, in whole pixels; none where they lie over the content. */
export function scrollbarsOf(el: HTMLElement, computed: CSSStyleDeclaration): { across: number; down: number } {
  // An inline box has no client size, and a table's is its border box; neither scrolls.
  if (/^(?:none|contents|inline)$|table/.test(computed.display)) return { across: 0, down: 0 };
  const reservesRoom = (overflow: string) =>
    overflow === 'auto' || overflow === 'scroll' || (overflow === 'hidden' && computed.getPropertyValue('scrollbar-gutter').includes('stable'));
  const border = (edge: string) => parseFloat(computed.getPropertyValue(`border-${edge}-width`)) || 0;
  return {
    across: reservesRoom(computed.overflowY) ? Math.max(0, Math.round(el.offsetWidth - el.clientWidth - border('left') - border('right'))) : 0,
    down: reservesRoom(computed.overflowX) ? Math.max(0, Math.round(el.offsetHeight - el.clientHeight - border('top') - border('bottom'))) : 0,
  };
}

/** Fills `box`, restated from `el`, with `el`'s text where its scroll offset left it. */
export function fillStandIn(el: TextControl, box: HTMLElement): void {
  const computed = getComputedStyle(el);
  const px = (name: string) => parseFloat(computed.getPropertyValue(name)) || 0;
  const write = (on: HTMLElement, declarations: Record<string, string>) => {
    for (const [name, value] of Object.entries(declarations)) on.style.setProperty(name, value, 'important');
  };
  const oneLine = el.localName === 'input';
  // `hidden` puts a box's baseline at its bottom edge, where a textarea's is; an input's is its text's, cut at the padding.
  write(box, oneLine ? { overflow: 'clip', 'overflow-clip-margin': 'content-box' } : { overflow: 'hidden' });
  // The platform draws an input's default 2px inset border as a 1px line.
  if (computed.appearance !== 'none' && EDGES.every((edge) => computed.getPropertyValue(`border-${edge}-style`) === 'inset' && computed.getPropertyValue(`border-${edge}-width`) === '2px')) {
    write(box, { 'border-style': 'solid', 'border-width': '1px' });
    for (const edge of EDGES) write(box, { [`padding-${edge}`]: `${px(`padding-${edge}`) + 1}px` });
  }
  const text = el.ownerDocument.createElement('fg-scrolled');
  text.setAttribute(FLAT, '');
  text.textContent = el.value;
  write(text, { translate: `${-el.scrollLeft}px ${-el.scrollTop}px` });
  if (oneLine) write(text, { display: 'flex', 'align-items': 'center', height: '100%', 'white-space': 'pre' });
  if (oneLine) {
    box.append(text);
    return;
  }
  const viewport = el.ownerDocument.createElement('fg-control-viewport');
  viewport.setAttribute(FLAT, '');
  write(box, {
    'box-sizing': 'border-box',
    width: `${el.offsetWidth}px`,
    height: `${el.offsetHeight}px`,
    padding: '0',
    'scrollbar-gutter': 'auto',
  });
  write(viewport, {
    display: 'flow-root',
    overflow: 'clip',
    'box-sizing': 'border-box',
    width: `${el.clientWidth}px`,
    height: `${el.clientHeight}px`,
    'margin-left': `${Math.max(0, el.clientLeft - px('border-left-width'))}px`,
    'margin-top': `${Math.max(0, el.clientTop - px('border-top-width'))}px`,
  });
  write(text, { display: 'block', padding: computed.padding });
  viewport.append(text);
  box.append(viewport);
}
