/**
 * What changes a story's look without moving its DOM: a hover or focus, a control's value (`:checked`, `:invalid`, a
 * form reset), a press (`:active`), an animation or transition starting, repeating or ending, and a `<details>` or
 * popover toggling. Heard in the capture phase, so an event that does not bubble, or that the story stops, still counts.
 */
const LOOK_EVENTS = [
  'pointerover',
  'pointerout',
  'focusin',
  'focusout',
  'input',
  'change',
  'reset',
  'pointerdown',
  'keydown',
  'animationstart',
  'animationiteration',
  'animationend',
  'animationcancel',
  'transitionend',
  'transitioncancel',
  'toggle',
] as const;

/** What ends a press. A press can end outside the element it began on, so these are heard on the whole document. */
const RELEASE_EVENTS = ['pointerup', 'pointercancel', 'keyup'] as const;

/** Whether an event begins a press, whose release is then heard wherever it lands. */
const isPress = (type: string) => type === 'pointerdown' || type === 'keydown';

/**
 * The records in `records` that leave something changed. A readout's hit test marks what it reads and lifts an inline
 * `pointer-events` for its length, putting each attribute back before the batch is delivered: an attribute whose value
 * at the end of the batch is the one before its first record changed nothing, and notified of it, the readout would
 * read and probe again.
 */
function lasting(records: readonly MutationRecord[]): MutationRecord[] {
  const first = new Map<Node, Map<string, MutationRecord>>();
  for (const r of records) {
    if (r.type !== 'attributes' || r.attributeName === null) continue;
    const byName = first.get(r.target) ?? new Map<string, MutationRecord>();
    first.set(r.target, byName);
    const name = `${r.attributeNamespace ?? ''} ${r.attributeName}`;
    if (!byName.has(name)) byName.set(name, r);
  }
  const unchanged = (r: MutationRecord) => {
    const at = first.get(r.target)?.get(`${r.attributeNamespace ?? ''} ${r.attributeName}`);
    if (!at) return false;
    const el = r.target as Element;
    const now = r.attributeNamespace ? el.getAttributeNS(r.attributeNamespace, r.attributeName!) : el.getAttribute(r.attributeName!);
    return now === at.oldValue;
  };
  return records.filter((r) => r.type !== 'attributes' || !unchanged(r));
}

/** Every open shadow root in `el`'s tree, and in theirs: a MutationObserver does not cross into one, nor does an event that is not composed. */
function openRootsIn(el: Element): ShadowRoot[] {
  const out: ShadowRoot[] = [];
  const visit = (tree: Element | ShadowRoot) => {
    const all = tree.querySelectorAll('*');
    for (const at of tree.nodeType === Node.ELEMENT_NODE ? [tree as Element, ...all] : all) {
      if (!at.shadowRoot) continue;
      out.push(at.shadowRoot);
      visit(at.shadowRoot);
    }
  };
  visit(el);
  return out;
}

const OBSERVED: MutationObserverInit = { subtree: true, childList: true, characterData: true, attributes: true, attributeOldValue: true };

/** Calls `notify` whenever the element it is pointed at, or an open shadow root inside it, changes; pointing it at null stops it. */
export function createStoryWatcher(notify: () => void): (el: HTMLElement | null) => void {
  let watched: HTMLElement | null = null;
  // The open roots inside `watched` heard so far: each is observed and listened to as `watched` is.
  let roots: ShadowRoot[] = [];
  // Whether a press began inside the watched element and has not yet been released.
  let pressed = false;
  const onLook = (e: Event) => {
    if (isPress(e.type)) pressed = true;
    notify();
  };
  const onRelease = () => {
    if (!pressed) return;
    pressed = false;
    notify();
  };
  const listen = (tree: Node, on: boolean) => {
    for (const type of LOOK_EVENTS) {
      if (on) tree.addEventListener(type, onLook, true);
      else tree.removeEventListener(type, onLook, true);
    }
  };
  /** Observes the open roots inside `watched` it had not heard of: one attached since is found by the change that added its host. */
  const reachRoots = () => {
    if (!watched) return;
    for (const root of openRootsIn(watched)) {
      if (roots.includes(root)) continue;
      roots.push(root);
      observer?.observe(root, OBSERVED);
      listen(root, true);
    }
  };
  const observer =
    typeof MutationObserver === 'undefined'
      ? null
      : new MutationObserver((records) => {
          const changed = lasting(records);
          if (changed.length === 0) return;
          if (changed.some((r) => r.type === 'childList')) reachRoots();
          notify();
        });
  return (el) => {
    if (el === watched) return;
    observer?.disconnect();
    if (watched) {
      listen(watched, false);
      for (const root of roots) listen(root, false);
      for (const type of RELEASE_EVENTS) watched.ownerDocument.removeEventListener(type, onRelease, true);
    }
    watched = el;
    roots = [];
    pressed = false;
    if (!el) return;
    observer?.observe(el, OBSERVED);
    listen(el, true);
    reachRoots();
    for (const type of RELEASE_EVENTS) el.ownerDocument.addEventListener(type, onRelease, true);
  };
}
