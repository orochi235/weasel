/**
 * Which node a recorded op is of, told apart from another later given the same id. A scene keeps one of these for its
 * nodes and one for its layers; "node" below stands for either.
 *
 * A recorded op notes the node object it put in, took, or edited. Undoing a removal, or redoing an add, brings its node
 * back as a new object with the same identity. A node an edit placed independently under the same id has its own
 * identity.
 */

/** A class extending this adds its private fields to the object its constructor is handed. */
class Stamped {
  constructor(object: object) { return object; }
}

class LineageToken {}

/** An identity shared by reincarnations, stamped only when a node first returns. */
class Lineage extends Stamped {
  #token: LineageToken;

  private constructor(node: object, token: LineageToken) {
    super(node);
    this.#token = token;
  }

  static of(node: object): object {
    return #token in node ? node.#token : node;
  }

  static restore(noted: object, node: object): void {
    if (noted === node) return;
    const identity = Lineage.of(noted);
    const token = identity instanceof LineageToken ? identity : new LineageToken();
    if (token !== identity) new Lineage(noted, token);
    if (#token in node) node.#token = token;
    else new Lineage(node, token);
  }
}

/** What an op holds of a node: the object it was when the op first noted it. Undefined for one it could not see. */
export type Noted = object | undefined;

/** The nodes of a saved op whose ids named other nodes, or none, by then, each with a number every op of that node
 *  shares. */
export type OtherNodes = readonly (readonly [id: string, node: number])[];

/** Finds the nodes one saved snapshot's ops note. */
export interface Adoption {
  /** The node an op has under `id`: the one `others` lists, else the one live there, or while none is, the one
   *  every op that names `id` and lists no other shares. */
  node(id: string, others: OtherNodes | undefined): object;
}

type Taken = readonly { readonly id: string }[];

export interface NodeLineage {
  /** The node live under `id`, for an op that edits it in place to note. */
  edited(id: string): Noted;
  /** The node live under `id`. */
  live(id: string): object | undefined;
  /** An op that `noted` a node before put it under `id`: what it notes now. */
  made(id: string, noted: Noted): Noted;
  /** The undo of an add is about to take out the node under `id`. */
  unmaking(id: string): void;
  /** An edit nobody recorded added a node, or removed the nodes `removed` names. */
  unrecorded(removed?: Taken, heldIds?: () => ReadonlySet<string>): void;
  /** What a removal about to take `taken` notes, when it has `noted` nothing yet. */
  taking(taken: Taken): readonly Noted[];
  /** The undo of a removal that `noted` `taken` brought them back: what it notes now. */
  returned(taken: Taken, noted: readonly Noted[] | undefined): readonly Noted[];
  /** Whether `live` is known not to be the node `noted`. */
  differs(noted: Noted, live: object): boolean;
  /** Whether some node live now may not be the one a recorded op noted under its id. */
  mixed(): boolean;
  vacatedSize(): number;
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

type PeerSlot = WeakRef<object> | number;

/** Keep only live references and counts of dead slots above them, in restore order. */
function compact(slots: readonly PeerSlot[]): PeerSlot[] {
  const live: PeerSlot[] = [];
  let dead = 0;
  for (const slot of slots) {
    if (typeof slot === 'number') dead += slot;
    else if (slot.deref() === undefined) dead++;
    else {
      if (live.length > 0 && dead > 0) live.push(dead);
      live.push(slot);
      dead = 0;
    }
  }
  if (live.length > 0 && dead > 0) live.push(dead);
  return live;
}

/** Peer removals wait in order, without keeping their departed nodes or identities alive. */
export function createPeerTakes() {
  const taken = new Map<string, PeerSlot[]>();
  let count = 0;
  let sweepAt = 64;
  let saved: Map<string, PeerSlot[] | undefined> | null = null;
  const save = (id: string): void => {
    if (saved !== null && !saved.has(id)) saved.set(id, taken.get(id)?.slice());
  };
  const sweep = (): void => {
    count = 0;
    for (const [id, stack] of taken) {
      const live = compact(stack);
      if (live.length === 0) taken.delete(id);
      else taken.set(id, live);
      count += live.length;
    }
    sweepAt = Math.max(64, count * 2);
  };
  return {
    note(id: string, identity: object): void {
      save(id);
      const ref = new WeakRef(identity);
      const stack = taken.get(id);
      if (stack === undefined) taken.set(id, [ref]);
      else stack.push(ref);
      if (++count >= sweepAt && saved === null) sweep();
    },
    back(id: string): object | undefined {
      const stack = taken.get(id);
      if (stack === undefined) return undefined;
      save(id);
      const slot = stack.pop();
      if (slot === undefined) return undefined;
      if (typeof slot === 'number' && slot > 1) stack.push(slot - 1);
      else count--;
      if (stack.length === 0) taken.delete(id);
      return typeof slot === 'number' ? undefined : slot.deref();
    },
    transaction<T>(run: () => T): T {
      if (saved !== null) return run();
      const before = count;
      saved = new Map();
      try {
        const result = run();
        if (count >= sweepAt) sweep();
        return result;
      } catch (error) {
        for (const [id, stack] of saved) {
          if (stack === undefined) taken.delete(id);
          else taken.set(id, stack);
        }
        count = before;
        throw error;
      } finally {
        saved = null;
      }
    },
    clear(): void {
      taken.clear();
      count = 0;
      sweepAt = 64;
    },
    size: () => taken.size,
  };
}

/** IDs an unrecorded edit vacated while history could still name their nodes. */
function createVacatedIds() {
  const ids = new Set<string>();
  let sweepAt = 64;
  return {
    note(removed: Taken, heldIds?: () => ReadonlySet<string>): void {
      for (const { id } of removed) ids.add(id);
      if (ids.size < sweepAt || heldIds === undefined) return;
      const held = heldIds();
      for (const id of ids) if (!held.has(id)) ids.delete(id);
      sweepAt = Math.max(64, ids.size * 2);
    },
    has: (id: string) => ids.has(id),
    size: () => ids.size,
    clear(): void {
      ids.clear();
      sweepAt = 64;
    },
  };
}

/** An {@link Adoption} over `nodes`. `adopted` is told of each op read, and whether it names a node other than the one now
 *  under its id. */
function createAdoption(nodes: { get(id: string): object | undefined }, adopted: (another: boolean) => void): Adoption {
  const absent = new Map<string, object>();
  const others = new Map<number, object>();
  return {
    node(id, listed) {
      const other = listed?.find((o) => o[0] === id)?.[1];
      adopted(other !== undefined);
      return other === undefined ? nodes.get(id) ?? standIn(absent, id) : standIn(others, other);
    },
  };
}

export function createNodeLineage(nodes: { get(id: string): object | undefined }): NodeLineage {
  /** An op has noted a node, and one other than the add that made it has. */
  let noting = false;
  let shared = false;
  let mixed = false;
  let peer = false;
  const vacated = createVacatedIds();
  const peerTakes = createPeerTakes();
  /** Nodes a peer's undo of an add took out, for its redo to bring back: the wire names a redone add as a fresh one. */
  const peerUnmade = createPeerTakes();
  const numbers = new WeakMap<object, number>();
  let lastNumber = 0;
  let current: Adoption | null = null;

  function restoreIdentity(noted: object, node: object): void {
    const before = Lineage.of(noted);
    Lineage.restore(noted, node);
    const number = numbers.get(before);
    if (number !== undefined) numbers.set(Lineage.of(node), number);
  }

  const adoption = (): Adoption => createAdoption(nodes, (another) => {
    noting = shared = true;
    if (another) mixed = true;
  });

  return {
    edited(id) {
      noting = shared = true;
      return nodes.get(id);
    },
    live: (id) => nodes.get(id),
    unmaking(id) {
      const node = peer && noting ? nodes.get(id) : undefined;
      if (node !== undefined) peerUnmade.note(id, Lineage.of(node));
    },
    made(id, before) {
      if ((peer && noting) || vacated.has(id)) {
        mixed = true;
        vacated.clear();
      }
      const noted = before ?? (peer ? peerUnmade.back(id) : undefined);
      const node = nodes.get(id);
      if (node === undefined) return noted;
      noting = true;
      // While only adds have noted nodes, no other op has to find this one from the one it noted.
      if (noted === undefined || noted === node || !shared) return node;
      restoreIdentity(noted, node);
      return noted;
    },
    unrecorded(removed, heldIds) {
      if (!noting || mixed) return;
      if (removed !== undefined) return vacated.note(removed, heldIds);
      mixed = true;
      vacated.clear();
    },
    taking(taken) {
      noting = shared = true;
      if (taken.length === 1 && !peer) return [nodes.get(taken[0]!.id)];
      const noted: Noted[] = [];
      for (const { id } of taken) {
        const node = nodes.get(id);
        if (peer && node !== undefined) peerTakes.note(id, Lineage.of(node));
        noted.push(node);
      }
      return noted;
    },
    returned(taken, noted) {
      const only = taken.length === 1 ? noted?.[0] : undefined;
      if (only !== undefined) {
        restoreIdentity(only, nodes.get(taken[0]!.id)!);
        return noted!;
      }
      const out: Noted[] = [];
      for (let i = 0; i < taken.length; i++) {
        const { id } = taken[i]!;
        const was = noted?.[i] ?? (peer ? peerTakes.back(id) : undefined);
        const node = nodes.get(id);
        if (was !== undefined && node !== undefined && was !== node) restoreIdentity(was, node);
        out.push(was ?? node);
      }
      return out;
    },
    differs: (noted, live) => noted !== undefined && noted !== live && Lineage.of(noted) !== Lineage.of(live),
    mixed: () => mixed,
    vacatedSize: vacated.size,
    numberOf(noted) {
      const node = Lineage.of(noted);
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
        return peerTakes.transaction(() => peerUnmade.transaction(fn));
      } finally {
        peer = outer;
      }
    },
    forget() {
      noting = shared = mixed = false;
      vacated.clear();
      peerTakes.clear();
      peerUnmade.clear();
    },
  };
}
