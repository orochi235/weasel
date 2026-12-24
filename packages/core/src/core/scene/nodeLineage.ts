/**
 * Which node a recorded add or removal is of, told apart from another later given the same id.
 *
 * A recorded op notes the node object it put in or took. Undoing a removal, or redoing an add, brings its node back as
 * a new object, so the one noted is linked to the one that took its place: following the links from a noted node ends
 * at the node it is now. A node an edit nobody recorded put under the id is at the end of no such trail.
 */
import type { NodeId } from './types';

/** A class extending this adds its private fields to the object its constructor is handed. */
class Stamped {
  constructor(object: object) { return object; }
}

/** The object that took a departed node's place, in a private field added to the departed one: it goes with that
 *  object, nothing that reads or compares the object sees it, and it costs a fraction of the `WeakMap` entry that each
 *  undo of a removal would otherwise pay for. */
class Successor extends Stamped {
  #node: object;
  private constructor(departed: object, node: object) {
    super(departed);
    this.#node = node;
  }
  static set(departed: object, node: object): void {
    if (#node in departed) departed.#node = node;
    else new Successor(departed, node);
  }
  static of(node: object): object | undefined {
    return #node in node ? node.#node : undefined;
  }
}

/** What an op holds of a node: the object it was when the op first noted it. Undefined for one it could not see. */
export type Noted = object | undefined;

/** The node `noted` is now, or last was. */
function latest(noted: object): object {
  let at = noted;
  for (let next = Successor.of(at); next !== undefined; next = Successor.of(at)) at = next;
  return at;
}

/** `node` took the place of the node `noted`. Linked from where its trail ended, for any op that noted it on the way,
 *  and from `noted` itself, so a step walked back and forth lengthens no trail. */
function follow(noted: object, node: object): void {
  const last = latest(noted);
  if (last !== noted) Successor.set(last, node);
  Successor.set(noted, node);
}

/** The nodes of a saved op whose ids named other nodes, or none, by then, each with a number every op of that node
 *  shares. */
export type OtherNodes = readonly (readonly [id: string, node: number])[];

/** Finds the nodes one saved snapshot's ops note. */
export interface Adoption {
  /** The node an op has under `id`: the one `others` lists, else the one live there, or while none is, the one
   *  every op that names `id` and lists no other shares. */
  node(id: NodeId, others: OtherNodes | undefined): object;
}

type Taken = readonly { id: NodeId }[];

export interface NodeLineage {
  /** An op that `noted` a node before put it under `id`: what it notes now. */
  made(id: NodeId, noted: Noted): Noted;
  /** An edit nobody recorded added a node, or removed the nodes `removed` names. */
  unrecorded(removed?: Taken): void;
  /** What a removal about to take `taken` notes, when it has `noted` nothing yet. */
  taking(taken: Taken): readonly Noted[];
  /** The undo of a removal that `noted` `taken` brought them back: what it notes now. */
  returned(taken: Taken, noted: readonly Noted[] | undefined): readonly Noted[];
  /** Whether `live` is known not to be the node `noted`. */
  differs(noted: Noted, live: object): boolean;
  /** Whether some node live now may not be the one a recorded op noted under its id. */
  mixed(): boolean;
  /** The number the saved form names `noted` by. */
  numberOf(noted: object): number;
  /** Run `fn`, which reads one snapshot, with its {@link Adoption} as {@link adoption}. */
  adopting<T>(fn: () => T): T;
  adoption(): Adoption;
  /** Run a step applying another scene's ops, where a removal and the restore of its node are separate ops. */
  fromPeer<T>(fn: () => T): T;
  /** The history was dropped, and every note with it. */
  forget(): void;
}

/** What `map` holds under `key`, or a stand-in for a node that is not here, which it then holds. */
function standIn<K>(map: Map<K, object>, key: K): object {
  const held = map.get(key) ?? {};
  map.set(key, held);
  return held;
}

/** The nodes other scenes' ops removed, each for the op that restores it. Held weakly: one that some op here noted is
 *  held by that op, and no other needs finding. */
export function createPeerTakes() {
  const taken = new Map<NodeId, WeakRef<object>>();
  // Entries whose node is gone are swept once the map doubles since the last sweep, holding it near twice the live.
  let sweepAt = 64;
  const sweep = (): void => {
    for (const [id, ref] of taken) if (ref.deref() === undefined) taken.delete(id);
    sweepAt = Math.max(64, taken.size * 2);
  };
  return {
    note(id: NodeId, node: object): void {
      taken.set(id, new WeakRef(node));
      if (taken.size >= sweepAt) sweep();
    },
    back(id: NodeId): object | undefined {
      const node = taken.get(id)?.deref();
      taken.delete(id);
      return node;
    },
    clear: () => taken.clear(),
    /** How many entries it holds, collected ones included. */
    size: () => taken.size,
  };
}

export function createNodeLineage(nodes: ReadonlyMap<NodeId, object>): NodeLineage {
  /** An op has noted a node, and a removal has. */
  let noting = false;
  let removing = false;
  let mixed = false;
  let peer = false;
  /** Ids whose node an unrecorded edit removed while ops had noted nodes, until a recorded add reuses one. */
  const vacated = new Set<NodeId>();
  const peerTakes = createPeerTakes();
  const numbers = new WeakMap<object, number>();
  let lastNumber = 0;
  let current: Adoption | null = null;

  const adoption = (): Adoption => {
    const absent = new Map<NodeId, object>();
    const others = new Map<number, object>();
    return {
      node(id, listed) {
        noting = removing = true;
        const other = listed?.find((o) => o[0] === id)?.[1];
        if (other === undefined) return nodes.get(id) ?? standIn(absent, id);
        mixed = true;
        return standIn(others, other);
      },
    };
  };

  return {
    made(id, noted) {
      if ((peer && noting) || vacated.has(id)) {
        mixed = true;
        vacated.clear();
      }
      const node = nodes.get(id);
      if (node === undefined) return noted;
      noting = true;
      // Only a removal notes a node another op did, and then has to find this one from that.
      if (noted === undefined || noted === node || !removing) return node;
      follow(noted, node);
      return noted;
    },
    unrecorded(removed) {
      if (!noting || mixed) return;
      if (removed === undefined) mixed = true;
      else for (const { id } of removed) vacated.add(id);
    },
    taking(taken) {
      noting = removing = true;
      if (taken.length === 1 && !peer) return [nodes.get(taken[0]!.id)];
      const noted: Noted[] = [];
      for (const { id } of taken) {
        const node = nodes.get(id);
        if (peer && node !== undefined) peerTakes.note(id, node);
        noted.push(node);
      }
      return noted;
    },
    returned(taken, noted) {
      const only = taken.length === 1 ? noted?.[0] : undefined;
      if (only !== undefined) {
        follow(only, nodes.get(taken[0]!.id)!);
        return noted!;
      }
      const out: Noted[] = [];
      for (let i = 0; i < taken.length; i++) {
        const { id } = taken[i]!;
        const was = noted?.[i] ?? (peer ? peerTakes.back(id) : undefined);
        const node = nodes.get(id);
        if (was !== undefined && node !== undefined && was !== node) follow(was, node);
        out.push(was ?? node);
      }
      return out;
    },
    differs: (noted, live) => noted !== undefined && noted !== live && latest(noted) !== live,
    mixed: () => mixed,
    numberOf(noted) {
      const node = latest(noted);
      const n = numbers.get(node) ?? ++lastNumber;
      numbers.set(node, n);
      return n;
    },
    adopting(fn) {
      current = adoption();
      try {
        return fn();
      } finally {
        current = null;
      }
    },
    adoption: () => current ?? adoption(),
    fromPeer(fn) {
      const outer = peer;
      peer = true;
      try {
        return fn();
      } finally {
        peer = outer;
      }
    },
    forget() {
      noting = removing = mixed = false;
      vacated.clear();
      peerTakes.clear();
    },
  };
}
