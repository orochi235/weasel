import { composedParentOf } from '@weasel-js/gestures';
import { cssTokens } from '@weasel-js/svg';
import { stuckOffset, writeAll } from './captureMeasure';

export type GeneratedBox = '::before' | '::after';

function scrollport(el: Element, main: Element | null): Element | undefined {
  for (let at: Element | null = el; at; at = composedParentOf(at)) {
    const style = getComputedStyle(at);
    if (style.display !== 'contents' && /auto|scroll|hidden/.test(`${style.overflowX} ${style.overflowY}`)) {
      return at === main || at.scrollLeft || at.scrollTop ? at : undefined;
    }
    if (at === main) return undefined;
  }
  return undefined;
}

/** Generated boxes have no DOM rect. Measure a substitute in their exact flow position and remove it before capture resumes. */
export function stickyPseudoOffset(el: Element, pseudo: GeneratedBox, style: CSSStyleDeclaration, main: Element | null): string | undefined {
  if (style.position !== 'sticky' || style.display === 'none' || style.content === 'none' || style.content === 'normal') return undefined;
  const scroller = scrollport(el, main);
  if (!scroller || !(el instanceof HTMLElement) || el.shadowRoot) return undefined;
  const probe = el.ownerDocument.createElement('span');
  const content = [...cssTokens(style.content)];
  const alternate = content.findIndex((token) => token.kind === 'delim' && token.value === '/');
  probe.textContent = (alternate < 0 ? content : content.slice(0, alternate))
    .filter((token) => token.kind === 'string').map((token) => token.value).join('');
  writeAll(probe, Object.fromEntries(Array.from(style, (name) => [name, style.getPropertyValue(name)])));
  writeAll(probe, { visibility: 'hidden', animation: 'none', transition: 'none' });
  const hidden = { display: 'none', content: 'none' };
  const animation = el.animate([hidden, hidden], { pseudoElement: pseudo, duration: 1, fill: 'both' });
  animation.pause();
  try {
    if (style.display !== 'none' && style.content !== 'none') return undefined;
    if (pseudo === '::before') el.prepend(probe);
    else el.append(probe);
    const { x, y } = stuckOffset(probe, scroller);
    return `${y}px auto auto ${x}px`;
  } finally {
    probe.remove();
    animation.cancel();
  }
}
