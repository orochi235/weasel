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
    if (el.type === 'checkbox' || el.type === 'radio') out.toggleAttribute('checked', el.checked);
    else if (el.type === 'password') out.removeAttribute('value');
    else if (el.type !== 'file') out.setAttribute('value', el.value);
  }
  for (const [el, out] of counterparts<HTMLTextAreaElement>(source, copy, 'textarea')) out.textContent = el.value;
  for (const [el, out] of counterparts<HTMLOptionElement>(source, copy, 'option')) out.toggleAttribute('selected', el.selected);
}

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
