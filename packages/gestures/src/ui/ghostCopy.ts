/**
 * A static copy of `el` for a drag ghost to hold: its markup as drawn, with nothing of it live. Copying the element
 * rather than rendering its content again keeps a component in it from mounting twice, its effects and state with it.
 * IDs and names are stripped, and copied controls have no form owner. Canvas pixels and the current values,
 * checked state, and selected options of fields are carried over.
 */
export function ghostCopy<E extends Element>(el: E): E {
  const copy = el.cloneNode(true) as E;
  const from = [el, ...el.querySelectorAll('*')];
  const to = [copy, ...copy.querySelectorAll('*')];
  from.forEach((src, i) => {
    const dst = to[i]!;
    dst.removeAttribute('id');
    dst.removeAttribute('name');
    if (src.matches('button, fieldset, input, object, output, select, textarea')
      || (src.constructor as { formAssociated?: boolean }).formAssociated) dst.setAttribute('form', '');
    else dst.removeAttribute('form');
    copyLiveState(src, dst);
  });
  return copy;
}

/** What `cloneNode` leaves on `src` and not on its copy `dst`. */
function copyLiveState(src: Element, dst: Element): void {
  switch (src.localName) {
    case 'input': {
      const [s, d] = [src as HTMLInputElement, dst as HTMLInputElement];
      // A file input's value can only be cleared.
      if (s.type !== 'file') d.value = s.value;
      d.checked = s.checked;
      d.indeterminate = s.indeterminate;
      if (s.selectionStart !== null) d.setSelectionRange(s.selectionStart, s.selectionEnd, s.selectionDirection ?? undefined);
      break;
    }
    case 'textarea': {
      const [s, d] = [src as HTMLTextAreaElement, dst as HTMLTextAreaElement];
      d.value = s.value;
      d.setSelectionRange(s.selectionStart, s.selectionEnd, s.selectionDirection);
      break;
    }
    case 'select': {
      const d = dst as HTMLSelectElement;
      Array.from((src as HTMLSelectElement).options, (o, i) => { if (d.options[i]) d.options[i].selected = o.selected; });
      break;
    }
    case 'canvas': {
      const s = src as HTMLCanvasElement;
      if (s.width === 0 || s.height === 0) break;
      // A canvas already holding another kind of context hands out no 2D one, and one that is tainted cannot be read.
      try { (dst as HTMLCanvasElement).getContext('2d')?.drawImage(s, 0, 0); } catch { /* drawn blank */ }
      break;
    }
  }
}
