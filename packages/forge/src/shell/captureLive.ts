/** What a story capture's clone of the host has to be told: the live state no clone or serializer carries. */

/** Pairs of each element `selector` finds in `source` with its counterpart in `copy`, a deep clone of it. */
function counterparts<E extends Element>(source: Element, copy: Element, selector: string): [E, E][] {
  const copies = copy.querySelectorAll<E>(selector);
  return Array.from(source.querySelectorAll<E>(selector), (el, i): [E, E] => [el, copies[i]!]);
}

/**
 * Writes each form control's live state onto its copy's attributes, which are all a clone and a serializer carry: what
 * was typed, ticked or picked. A password's value is left out, its markup's included, since the capture would hold it
 * in the clear.
 */
export function keepFormState(source: Element, copy: Element): void {
  for (const [el, out] of counterparts<HTMLInputElement>(source, copy, 'input')) {
    if (el.type === 'checkbox' || el.type === 'radio') keepChecked(el, out);
    else if (el.type === 'password') out.removeAttribute('value');
    else if (el.type !== 'file') out.setAttribute('value', el.value);
  }
  for (const [el, out] of counterparts<HTMLTextAreaElement>(source, copy, 'textarea')) out.textContent = el.value;
  for (const [el, out] of counterparts<HTMLOptionElement>(source, copy, 'option')) out.toggleAttribute('selected', el.selected);
  // A single select with nothing picked picks its first option once it is markup again; a hidden blank one keeps it blank.
  for (const [el, out] of counterparts<HTMLSelectElement>(source, copy, 'select')) {
    if (el.multiple || el.size > 1 || el.selectedIndex !== -1) continue;
    const blank = out.ownerDocument.createElement('option');
    blank.setAttribute('selected', '');
    blank.setAttribute('disabled', '');
    blank.setAttribute('hidden', '');
    out.prepend(blank);
  }
}

const MIXED = 'data-fg-indeterminate';

/** A checkbox or radio's `checked`, and a checkbox's mixed state, which only a property holds, as a mark `liveCss` reads. */
function keepChecked(el: HTMLInputElement, out: HTMLInputElement): void {
  out.toggleAttribute('checked', el.checked);
  if (el.type !== 'checkbox' || !el.indeterminate) return;
  const style = getComputedStyle(el);
  out.setAttribute(MIXED, style.appearance === 'none' ? '' : 'native');
  if (style.accentColor && style.accentColor !== 'auto') out.style.setProperty('--fg-mixed', style.accentColor);
}

/** `css` with each `:indeterminate` also matching a copy `keepFormState` marked mixed, as the live control matched it. */
export const liveCss = (css: string): string => css.replace(/:indeterminate\b/g, `:is(:indeterminate, [${MIXED}])`);

/** A stand-in for the platform's own mixed checkbox, which no markup can ask for, under any rule the story writes. */
export const LIVE_STATE_CSS = `:where([${MIXED}='native']){appearance:none;box-sizing:border-box;width:13px;height:13px;margin:3px 3px 3px 4px;border-radius:2px;background:var(--fg-mixed, AccentColor) linear-gradient(Canvas, Canvas) center / 7px 2px no-repeat}`;

/**
 * Swaps each canvas in `copy` for an `<img>` of its source's pixels, since a clone carries no bitmap. A canvas that
 * refuses to be read (drawn from another origin) stays a blank canvas.
 */
export function keepCanvases(source: Element, copy: Element): void {
  for (const [el, out] of counterparts<HTMLCanvasElement>(source, copy, 'canvas')) {
    let src: string;
    try {
      src = el.toDataURL();
    } catch {
      continue;
    }
    const img = copy.ownerDocument.createElement('img');
    for (const { name, value } of Array.from(out.attributes)) img.setAttribute(name, value);
    // Styles written for `canvas` no longer match: the picture keeps the size the canvas was laid out at.
    img.style.width = `${el.offsetWidth}px`;
    img.style.height = `${el.offsetHeight}px`;
    img.setAttribute('src', src);
    out.replaceWith(img);
  }
}
