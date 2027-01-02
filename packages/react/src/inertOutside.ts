import type { Claim } from '@weasel-js/registry';
import { claimAttribute } from './claimAttribute';
import { laidOutIn, layoutRootsOf, rootsOf, slottableRootsOf, watchRoots } from './elementRoots';
import { recheckSlowly } from './slowRecheck';

const OVERLAY = 'data-weasel-overlay';

/** `el` and everything it is laid out inside, outward, through the slots and hosts of open shadow roots. */
function chainOf(el: Element): Element[] {
  const chain: Element[] = [];
  for (let at: Element | null = el; at; at = laidOutIn(at)) chain.push(at);
  return chain;
}

/** Whether `el` comes after `kept` in document order, compared where the two share a tree. */
function follows(el: Element, kept: Element): boolean {
  const hosts = (of: Element) => [of, ...rootsOf(of).flatMap((root) => ('host' in root ? [root.host] : []))];
  for (const a of hosts(kept)) {
    const b = hosts(el).find((other) => other.getRootNode() === a.getRootNode());
    if (b) return (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
  }
  return false;
}

interface Plan {
  inert: Set<Element>;
  settled: Set<ParentNode>;
  orderParents: Set<Node>;
}

function belongsUnder(child: Element, root: Element, kept: ReadonlyMap<Element, readonly Element[]>): boolean {
  let under = false;
  for (let at: Element | null = child; at; at = laidOutIn(at)) {
    if (kept.has(at)) return false;
    if (at === root) under = true;
  }
  return under;
}

function settle(
  parent: ParentNode, branches: ReadonlySet<Element>, outside: readonly Element[],
  root: Element, kept: ReadonlyMap<Element, readonly Element[]>, plan: Plan,
): void {
  plan.settled.add(parent);
  let above = false;
  for (const child of Array.from(parent.children)) {
    if (branches.has(child)) above = true;
    else if (belongsUnder(child, root, kept)
      && (!child.hasAttribute(OVERLAY) || !(above || outside.some((el) => follows(child, el))))) plan.inert.add(child);
  }
}

function planUnder(root: Element, kept: ReadonlyMap<Element, readonly Element[]>, plan: Plan): void {
  const above = chainOf(root);
  const branches = new Set<Element>();
  const parents = new Set<ParentNode>();
  const outside: Element[] = [];
  for (const [el, chain] of kept) {
    if (!el.isConnected || chain.some((at) => at !== el && kept.has(at))) continue;
    if (above.includes(el)) return;
    if (chain.includes(root)) {
      for (const at of chain.slice(0, chain.indexOf(root))) {
        branches.add(at);
        parents.add(at.parentNode as ParentNode);
      }
    } else {
      outside.push(el);
      for (const at of [...chain, ...above]) if (at.parentNode) plan.orderParents.add(at.parentNode);
      parents.add(root);
      if (root.shadowRoot) parents.add(root.shadowRoot);
    }
  }
  for (const parent of parents) settle(parent, branches, outside, root, kept, plan);
}

function planFor(chains: ReadonlyMap<Element, readonly Element[]>, explicitRoot?: Element): Plan {
  const groups = new Map<Element, Map<Element, readonly Element[]>>();
  for (const [el, chain] of chains) {
    const root = explicitRoot ?? el.ownerDocument.body ?? el.ownerDocument.documentElement;
    let group = groups.get(root);
    if (!group) groups.set(root, group = new Map());
    group.set(el, chain);
  }
  const plan: Plan = { inert: new Set(), settled: new Set(), orderParents: new Set() };
  for (const [root, group] of groups) planUnder(root, group, plan);
  return plan;
}

function watchSiblings(observer: MutationObserver, { settled, orderParents }: Plan): void {
  observer.disconnect();
  for (const parent of orderParents) observer.observe(parent, { childList: true });
  for (const parent of settled) {
    observer.observe(parent, { childList: true, attributeFilter: [OVERLAY] });
    for (const child of Array.from(parent.children)) {
      if (!settled.has(child)) observer.observe(child, {
        childList: orderParents.has(child), attributeFilter: [OVERLAY],
      });
    }
  }
}

interface Placement {
  chain: readonly Element[];
  doc: Document;
  connected: boolean;
}

function stoodStill(el: Element, was: Placement): boolean {
  if (el.ownerDocument !== was.doc || el.isConnected !== was.connected) return false;
  let index = 0;
  for (let at: Element | null = el; at; at = laidOutIn(at)) {
    if (at !== was.chain.at(index++)) return false;
  }
  return index === was.chain.length;
}

function watchPlacement(targets: ReadonlySet<Element>, update: () => void): () => void {
  const placements = new Map<Element, Placement>();
  const roots = new Set<Document | ShadowRoot>();
  const documents = new Set<Document>();
  for (const el of targets) {
    const doc = el.ownerDocument;
    placements.set(el, { chain: chainOf(el), doc, connected: el.isConnected });
    documents.add(doc);
    roots.add(doc);
    for (const root of layoutRootsOf(el)) roots.add(root);
    for (const root of slottableRootsOf(el)) roots.add(root);
  }
  const moved = () => {
    for (const [el, was] of placements) if (!stoodStill(el, was)) return true;
    return false;
  };
  const stopRoots = watchRoots(roots, (slotChanged) => { if (slotChanged || moved()) update(); });
  const stops = Array.from(documents, (doc) => recheckSlowly(doc, () => { if (moved()) update(); }));
  return () => {
    stopRoots();
    for (const stop of stops) stop();
  };
}

/**
 * Makes inert everything under `root` that holds none of `keep`, including an element that joins later, until the
 * returned undo. Each kept element is kept whole: nothing inside one is ever marked, so a kept element inside another,
 * or one beside a kept element inside a kept ancestor, stays live. `root` defaults to the body of the kept elements'
 * document, or its document element in a document without a body. A kept element may move, or sit in an open shadow root, whose own siblings of it and whose host's are made
 * inert alike.
 *
 * Nothing outside `root` is marked. With a kept element elsewhere in the page, everything under `root` is inert; with
 * one that contains `root`, nothing is. One taken out of the page asks for nothing until it is put back.
 *
 * An element another holder (a modal, a lightbox) also holds inert stays so until the last of them lets go, and one
 * inert by some other hand is left as it was. So are overlays (`data-weasel-overlay`) that follow a kept branch, which
 * sit above it: a popover it opens, or a modal stacked on it, opened later or in the same render. An overlay before
 * every kept branch sits beneath them and goes inert with the rest.
 */
export function inertOutside(keep: readonly Element[], root?: Element): () => void {
  const kept = [...keep];
  const made = new Map<Element, Claim<string>>();
  const targets = new Set(root ? [...kept, root] : kept);
  let live = true;
  let unwatch = () => {};
  const observer = new MutationObserver(() => update());
  const release = (el: Element): void => {
    const claim = made.get(el);
    made.delete(el);
    claim?.release();
  };
  const update = (): void => {
    if (!live) return;
    const plan = planFor(new Map(kept.map((el) => [el, chainOf(el)])), root);
    for (const el of [...made.keys()]) if (!plan.inert.has(el)) release(el);
    for (const el of plan.inert) {
      if (!live) return;
      if (made.has(el)) continue;
      const claim = claimAttribute(el, 'inert', '');
      if (live) made.set(el, claim);
      else claim.release();
    }
    if (!live) return;
    watchSiblings(observer, plan);
    unwatch();
    unwatch = watchPlacement(targets, update);
  };
  update();
  return () => {
    live = false;
    unwatch();
    observer.disconnect();
    for (const el of [...made.keys()]) release(el);
  };
}
