/**
 * A static copy of `el` for a drag ghost to hold: its markup as drawn, with nothing of it live. Copying the element
 * rather than rendering its content again keeps a component in it from mounting twice, its effects and state with it.
 * Every `id`, `name`, and `form` comes off, so the copy adds no second target for an id or a label, and a copied checked
 * radio cannot uncheck the one it copies; what cloning leaves behind comes across: a canvas's pixels and a field's
 * current value, checked state, and selection.
 */
export function ghostCopy<E extends Element>(el: E): E {
  const copy = el.cloneNode(true) as E;
  const from = [el, ...el.querySelectorAll('*')];
  const to = [copy, ...copy.querySelectorAll('*')];
  from.forEach((src, i) => {
    const dst = to[i]!;
    for (const name of ['id', 'name', 'form']) dst.removeAttribute(name);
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
      break;
    }
    case 'textarea':
      (dst as HTMLTextAreaElement).value = (src as HTMLTextAreaElement).value;
      break;
    case 'select': {
      const d = dst as HTMLSelectElement;
      const s = src as HTMLSelectElement;
      if (s.multiple) {
        Array.from(s.options).forEach((option, i) => { d.options.item(i)!.selected = option.selected; });
      } else {
        d.selectedIndex = s.selectedIndex;
      }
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
