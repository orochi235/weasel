/**
 * A static copy of `el` for a drag ghost to hold: its markup as drawn, with nothing of it live. Copying the element
 * rather than rendering its content again keeps a component in it from mounting twice, its effects and state with it.
 * Referenced paint targets get fresh ids. Other ids and names are stripped, and copied controls have no form owner, so
 * a copied checked radio cannot uncheck the one it copies. Canvas pixels and the current values, checked state, and
 * selection of fields are carried over.
 */
export function ghostCopy<E extends Element>(el: E): E {
  const copy = el.cloneNode(true) as E;
  const from = [el, ...el.querySelectorAll('*')];
  const to = [copy, ...copy.querySelectorAll('*')];
  const targets = new Map<string, Element>();
  from.forEach((src, i) => {
    const dst = to[i]!;
    if (src.id && !targets.has(src.id)) targets.set(src.id, dst);
    dst.removeAttribute('id');
    dst.removeAttribute('name');
    if (src.matches('button, fieldset, input, object, output, select, textarea')
      || (src.constructor as { formAssociated?: boolean }).formAssociated) dst.setAttribute('form', '');
    else dst.removeAttribute('form');
    copyLiveState(src, dst);
  });
  for (const dst of to) rewriteFragments(dst, targets);
  return copy;
}

const URL_FRAGMENT = /url\(\s*(?:"(#.*?)"|'(#.*?)'|(#(?:[^)\s]+)))\s*\)/gi;
const XLINK = 'http://www.w3.org/1999/xlink';
let nextGhostId = 0;

function rewriteFragments(el: Element, targets: ReadonlyMap<string, Element>): void {
  const replace = (fragment: string): string => {
    const target = targets.get(fragment.slice(1));
    if (!target) return fragment;
    if (!target.id) target.id = `wzl-ghost-${++nextGhostId}`;
    return `#${target.id}`;
  };
  for (const attr of el.attributes) {
    const value = attr.value;
    if (attr.localName === 'href' && (attr.namespaceURI === null || attr.namespaceURI === XLINK) && value.startsWith('#')) {
      attr.value = replace(value);
    } else if (attr.localName !== 'id') {
      const rewritten = value.replace(URL_FRAGMENT, (match: string, double?: string, single?: string, bare?: string) =>
        {
          const fragment = (double ?? single ?? bare)!;
          const next = replace(fragment);
          return next === fragment ? match : `url(${next})`;
        });
      if (rewritten !== value) attr.value = rewritten;
    }
  }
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
