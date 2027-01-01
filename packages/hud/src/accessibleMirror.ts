import { getOwn } from '@weasel-js/registry';
import type { Hud } from './hud';
import { treeRootOf } from './treeRoot';
import type { HudAccessibleNode, Widget } from './widget';

/** Give `el` the standard visually-hidden declarations. No stylesheet ships with this package. */
export function hideVisually(el: HTMLElement): void {
  Object.assign(el.style, {
    position: 'absolute', width: '1px', height: '1px', margin: '-1px', padding: '0',
    overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: '0',
  });
}

let mirrors = 0;

const withoutActive = (n: HudAccessibleNode): unknown =>
  ({ ...n, active: undefined, children: n.children?.map(withoutActive) });

// By position rather than key: keys may hold the `-` ids are joined with, and two paths of keys can join alike.
const childIdOf = (id: string, i: number) => `${id}-${i}`;

const CONTENT_NAME = 1;
const ACTIVE_OWNER = 2;
const roleFlags: Readonly<Record<string, number>> = {
  application: ACTIVE_OWNER,
  button: CONTENT_NAME,
  cell: CONTENT_NAME,
  checkbox: CONTENT_NAME,
  columnheader: CONTENT_NAME,
  combobox: ACTIVE_OWNER,
  grid: ACTIVE_OWNER,
  gridcell: CONTENT_NAME,
  heading: CONTENT_NAME,
  link: CONTENT_NAME,
  listbox: ACTIVE_OWNER,
  listitem: CONTENT_NAME,
  menu: ACTIVE_OWNER,
  menubar: ACTIVE_OWNER,
  menuitem: CONTENT_NAME,
  menuitemcheckbox: CONTENT_NAME,
  menuitemradio: CONTENT_NAME,
  option: CONTENT_NAME,
  radio: CONTENT_NAME,
  radiogroup: ACTIVE_OWNER,
  row: CONTENT_NAME,
  rowheader: CONTENT_NAME,
  searchbox: ACTIVE_OWNER,
  switch: CONTENT_NAME,
  tab: CONTENT_NAME,
  tablist: ACTIVE_OWNER,
  textbox: ACTIVE_OWNER,
  toolbar: ACTIVE_OWNER,
  tooltip: CONTENT_NAME,
  tree: ACTIVE_OWNER,
  treegrid: ACTIVE_OWNER,
  treeitem: CONTENT_NAME,
};

const hasRoleFlag = (role: string, flag: number): boolean => ((getOwn(roleFlags, role) ?? 0) & flag) !== 0;

/** The active node's id and the id of the widget holding it, with ids built under `id` as `build` builds them. */
function activeIn(node: HudAccessibleNode, id: string, within = id): { id: string; container: string } | null {
  const container = hasRoleFlag(node.role, ACTIVE_OWNER) ? id : within;
  for (const [i, child] of (node.children ?? []).entries()) {
    const childId = childIdOf(id, i);
    if (child.active) return { id: childId, container };
    const deeper = activeIn(child, childId, container);
    if (deeper) return deeper;
  }
  return null;
}

/** `node` and its children as elements, with ids under `id`. */
function build(doc: Document, node: HudAccessibleNode, id: string): HTMLElement {
  const el = doc.createElement('div');
  el.id = id;
  el.setAttribute('role', node.role);
  if (node.checked !== undefined) el.setAttribute('aria-checked', String(node.checked));
  if (node.selected !== undefined) el.setAttribute('aria-selected', String(node.selected));
  if (node.multiselectable) el.setAttribute('aria-multiselectable', 'true');
  if (node.busy) el.setAttribute('aria-busy', 'true');
  if (node.disabled) el.setAttribute('aria-disabled', 'true');
  if (node.current) el.setAttribute('aria-current', node.current);
  if (node.orientation) el.setAttribute('aria-orientation', node.orientation);
  if (node.range) {
    el.setAttribute('aria-valuenow', String(node.range.now));
    el.setAttribute('aria-valuemin', String(node.range.min));
    el.setAttribute('aria-valuemax', String(node.range.max));
  }
  if (node.description) el.setAttribute('aria-description', node.description);
  if (node.expanded !== undefined) {
    el.setAttribute('aria-haspopup', 'menu');
    el.setAttribute('aria-expanded', String(node.expanded));
  }
  if (node.label) {
    if (node.children?.length || !hasRoleFlag(node.role, CONTENT_NAME)) el.setAttribute('aria-label', node.label);
    else el.textContent = node.label;
  }
  for (const [i, child] of (node.children ?? []).entries()) el.appendChild(build(doc, child, childIdOf(id, i)));
  return el;
}

/**
 * Mirror the focused widget's `accessibleTree` as hidden DOM in the tree of `element`, the canvas that
 * holds DOM focus, whose references by id reach no further, which owns the mirror (`aria-owns`) and points at its active node
 * (`aria-activedescendant`) for as long as the widget keeps focus. Returns a detach.
 */
export function mirrorFocusedTree(element: HTMLElement, hud: Hud): (() => void) & { place(): void } {
  const prefix = `weasel-hud-a11y-${++mirrors}`;
  let root: HTMLElement | null = null;
  let shape = '';
  let unsubscribe: (() => void) | null = null;
  // The host's active descendant from before the mirror pointed it elsewhere. Only what the mirror wrote is
  // undone, so the host's own changes to either attribute since attach survive.
  let hostActive: string | null = null;
  let wroteActive: string | null = null;
  const unpointActive = () => {
    if (wroteActive === null) return;
    if (element.getAttribute('aria-activedescendant') === wroteActive) {
      if (hostActive === null) element.removeAttribute('aria-activedescendant');
      else element.setAttribute('aria-activedescendant', hostActive);
    }
    wroteActive = null;
  };
  const pointActive = (id: string) => {
    const now = element.getAttribute('aria-activedescendant');
    if (wroteActive === null || now !== wroteActive) hostActive = now;
    element.setAttribute('aria-activedescendant', id);
    wroteActive = id;
  };
  const unown = (id: string) => {
    const rest = (element.getAttribute('aria-owns') ?? '').split(/[\t\n\f\r ]+/).filter((t) => t && t !== id);
    if (rest.length) element.setAttribute('aria-owns', rest.join(' '));
    else element.removeAttribute('aria-owns');
  };

  const clear = () => {
    if (root) unown(root.id);
    root?.remove();
    root = null;
    shape = '';
    unpointActive();
  };

  const place = () => {
    if (!root) return;
    const tree = treeRootOf(element);
    const parent = 'body' in tree ? tree.body : tree;
    if (root.parentNode !== parent) parent.appendChild(root);
  };

  // A change of highlight alone moves the active descendant and leaves the elements in place, so
  // assistive tech keeps its place in them.
  const render = (w: Widget) => {
    const node = w.accessibleTree?.read();
    if (!node) { clear(); return; }
    const next = JSON.stringify(withoutActive(node));
    if (!root || next !== shape) {
      clear();
      root = build(element.ownerDocument, node, prefix);
      shape = next;
      hideVisually(root);
      const owns = element.getAttribute('aria-owns');
      element.setAttribute('aria-owns', owns ? `${owns} ${root.id}` : root.id);
    }
    place();
    const mirrored = [root, ...root.querySelectorAll('[id]')];
    for (const el of mirrored) el.removeAttribute('aria-activedescendant');
    const active = node.active ? { id: prefix, container: null } : activeIn(node, prefix);
    if (active) {
      mirrored.find((el) => el.id === active.container)?.setAttribute('aria-activedescendant', active.id);
      pointActive(active.id);
    } else {
      unpointActive();
    }
  };

  const follow = (w: Widget | null) => {
    unsubscribe?.();
    unsubscribe = null;
    clear();
    if (!w?.accessibleTree) return;
    unsubscribe = w.accessibleTree.subscribe(() => { if (hud.focused === w) render(w); });
    render(w);
  };

  const unfocus = hud.subscribeFocus(follow);
  const detach = () => {
    unfocus();
    try { unsubscribe?.(); } finally { clear(); }
  };
  try { follow(hud.focused); } catch (err) { detach(); throw err; }
  return Object.assign(detach, { place });
}
