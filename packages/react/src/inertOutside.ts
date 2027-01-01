import type { Claim } from '@weasel-js/registry';
import { claimAttribute } from './claimAttribute';
import { laidOutIn, rootsOf } from './elementRoots';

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

/** What the kept elements ask for as they stand: what to hold inert, and where a change would alter that. */
interface Plan {
  inert: Set<Element>;
  /** Nodes whose child lists decide the plan. */
  parents: Set<Node>;
  /** Of those, the ones whose children are held or left by it. */
  settled: Set<ParentNode>;
  /** Trees to watch whole, for a detached element to come back to. */
  trees: Set<Node>;
}

function settle(parent: ParentNode, branches: ReadonlySet<Element>, outside: readonly Element[], plan: Plan): void {
  plan.settled.add(parent);
  plan.parents.add(parent);
  let above = false;
  for (const child of Array.from(parent.children)) {
    if (branches.has(child)) above = true;
    else if (!child.hasAttribute(OVERLAY) || !(above || outside.some((el) => follows(child, el)))) plan.inert.add(child);
  }
}

/** Adds to `plan` what `keep` asks for under `root`. `homes` holds the trees each kept element was last in. */
function planUnder(root: Element, keep: readonly Element[], homes: ReadonlyMap<Element, readonly Node[]>, plan: Plan): void {
  const chains = new Map(keep.map((el) => [el, chainOf(el)]));
  // Only the outermost kept elements decide anything: a member another contains is kept with it.
  const outer = keep.filter((el) => !chains.get(el)!.some((at) => at !== el && chains.has(at)));
  const above = chainOf(root);
  const watchPlace = (chain: readonly Element[]): void => {
    for (const at of chain) if (at.parentNode) plan.parents.add(at.parentNode);
  };
  const branches = new Set<Element>();
  const parents = new Set<ParentNode>();
  const outside: Element[] = [];
  let whole = false;
  for (const el of outer) {
    const chain = chains.get(el)!;
    if (above.includes(el)) {
      whole = true;
      watchPlace(above);
    } else if (chain.includes(root)) {
      for (const at of chain.slice(0, chain.indexOf(root))) {
        branches.add(at);
        parents.add(at.parentNode as ParentNode);
      }
    } else if (el.isConnected) {
      outside.push(el);
      watchPlace([...chain, ...above]);
      parents.add(root);
      if (root.shadowRoot) parents.add(root.shadowRoot);
    } else {
      for (const tree of [root, el.ownerDocument, ...(homes.get(el) ?? [])]) plan.trees.add(tree);
    }
  }
  if (whole) return;
  for (const parent of parents) settle(parent, branches, outside, plan);
}

/** How to watch each node `plan` names, in one set of options: observing a node again replaces the options it had. */
function watchesFor(plan: Plan): Map<Node, MutationObserverInit> {
  const watches = new Map<Node, MutationObserverInit>();
  const add = (node: Node, options: MutationObserverInit) => watches.set(node, { ...watches.get(node), ...options });
  for (const parent of plan.parents) add(parent, { childList: true });
  for (const tree of plan.trees) add(tree, { childList: true, subtree: true });
  for (const parent of plan.settled) {
    // An overlay mark lifts a child above the kept one, and a slot's name or a child's own moves what it lays out.
    for (const child of Array.from(parent.children)) add(child, { attributeFilter: [OVERLAY, 'slot', 'name'] });
  }
  return watches;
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
  const homes = new Map<Element, readonly Node[]>();
  let live = true;
  const observer = new MutationObserver(() => update());
  const release = (el: Element): void => {
    const claim = made.get(el);
    made.delete(el);
    claim?.release();
  };
  const update = (): void => {
    for (const el of kept) if (el.isConnected) homes.set(el, rootsOf(el));
    const plan: Plan = { inert: new Set(), parents: new Set(), settled: new Set(), trees: new Set() };
    const rootOf = (el: Element): Element => root ?? el.ownerDocument.body ?? el.ownerDocument.documentElement;
    for (const top of new Set(kept.map(rootOf))) planUnder(top, kept.filter((el) => rootOf(el) === top), homes, plan);
    for (const el of [...made.keys()]) if (!plan.inert.has(el)) release(el);
    for (const el of plan.inert) {
      if (!live) return;
      if (made.has(el)) continue;
      const claim = claimAttribute(el, 'inert', '');
      if (live) made.set(el, claim);
      else claim.release();
    }
    if (!live) return;
    observer.disconnect();
    for (const [node, options] of watchesFor(plan)) observer.observe(node, options);
  };
  update();
  return () => {
    live = false;
    observer.disconnect();
    for (const el of [...made.keys()]) release(el);
  };
}
