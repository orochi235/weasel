import type { Timers } from '../audioTime';
import { getOwn } from '@weasel-js/registry';
import { blocked, drop, findLive, logical, reaches, touches, type Edge } from './edges';
import { createFader } from './fader';
import { replaceDef } from './replace';
import type { GraphNodeDef, GraphTarget } from './types';
import { checkAttach, checkFree, held } from './claims';
import { closesCycle, duplicateNode, noNode, noParam, noPort } from './errors';
import { checkedRamp, viewNode, type GraphView } from './validate';
import { createWrapper, releaseWrapper, runEach, type NodeWrapper } from './wrapper';

export interface EditsDeps {
  ctx: BaseAudioContext;
  timers: Timers;
  /** The fade for an edit made now: 0 unless the context is running. */
  fade(): number;
  /** Where an edge to `{ output: true }` lands. */
  output: AudioNode;
  /** Called when a node is added, to start it if the graph is playing. */
  onAdd(w: NodeWrapper): void;
  /** Called after every close finishes, to wake `settled`. */
  onSettle(): void;
}

/** The far end of `to`, checked: its wrapper (null for the output) and port. */
function target(live: (id: string) => NodeWrapper, to: GraphTarget): [NodeWrapper | null, string] {
  if ('output' in to) return [null, ''];
  const w = live(to.node);
  if (!w.ins.has(to.port)) throw noPort(to.node, to.port);
  return [w, to.port];
}

function viewOf(
  ctx: BaseAudioContext, nodes: ReadonlyMap<string, NodeWrapper>, edges: readonly Edge[], fadeMs: number,
): GraphView {
  const closing = new Set<string>();
  const inHook = new Set<GraphNodeDef>();
  for (const w of nodes.values()) {
    if (w.run.hook) inHook.add(w.run.def);
    for (const old of w.outgoing) if (old.run.hook) inHook.add(old.run.def);
  }
  for (const e of edges) {
    if (e.state !== 'closing') continue;
    for (const w of [e.from, e.to]) if (w && nodes.get(w.id) === w) closing.add(w.id);
  }
  return {
    context: ctx,
    held,
    inHook,
    nodes: new Map([...nodes].map(([id, w]) => [id, viewNode(w.run.def, [...w.outgoing].map((o) => o.run.def))])),
    edges: edges.filter(logical).map((e) => ({ from: e.from.id, to: e.to?.id ?? null, port: e.port })),
    fade: fadeMs,
    closing,
  };
}

/** Take out of `leaving` every wrapper no edge touches. */
function takeUntouched(leaving: Set<NodeWrapper>, edges: readonly Edge[]): NodeWrapper[] {
  const free = [...leaving].filter((w) => !edges.some((e) => touches(e, w)));
  for (const w of free) leaving.delete(w);
  return free;
}

/** How an edge opens and closes: through its own fader, a close sweeping once it lands, which wires what is no longer
 *  blocked and releases the leaving wrappers nothing touches, then wakes `settled`. */
function edgeLife(deps: EditsDeps, edges: Edge[], leaving: Set<NodeWrapper>) {
  const { ctx, timers, fade, output } = deps;

  /** Open `e` through a new fader; an edge whose fader cannot be built leaves the graph. */
  const wire = (e: Edge): void => {
    try {
      e.fader = createFader(ctx, timers, e.from.out, e.to ? e.to.ins.get(e.port)! : output);
    } catch (error) {
      drop(edges, e);
      throw error;
    }
    e.state = 'open';
    e.fader.open(fade(), deps.onSettle);
  };

  /** Wire what is no longer blocked, release what nothing touches, then wake `settled`. */
  const sweep = (): void => {
    try {
      runEach([
        () => runEach([...edges], (e) => { if (e.state === 'deferred' && !blocked(edges, e)) wire(e); }),
        () => runEach(takeUntouched(leaving, edges), (w) => releaseWrapper(w, ctx.currentTime)),
      ], (step) => step());
    } finally {
      deps.onSettle();
    }
  };

  /** Fade an open edge out; a deferred one was never wired and just goes. */
  const close = (e: Edge): void => {
    if (e.state === 'closing') return;
    if (e.state === 'deferred') {
      drop(edges, e);
      return;
    }
    e.state = 'closing';
    e.fader!.close(fade(), () => {
      drop(edges, e);
      sweep();
    });
  };

  return { wire, sweep, close };
}

/** The graph's nodes and edges: every structural edit, and the bookkeeping that
 *  lets a removed node finish fading out after its id is free again. */
export function createEdits(deps: EditsDeps) {
  const { ctx, timers, fade } = deps;
  const nodes = new Map<string, NodeWrapper>();
  /** Out of `nodes` at once, released once no edge touches them. */
  const leaving = new Set<NodeWrapper>();
  const edges: Edge[] = [];

  const live = (id: string): NodeWrapper => {
    const w = nodes.get(id);
    if (!w) throw noNode(id);
    return w;
  };

  const { wire, sweep, close } = edgeLife(deps, edges, leaving);

  return {
    live,
    has: (id: string) => nodes.has(id),
    ids: () => [...nodes.keys()],
    liveNodes: () => [...nodes.values()],
    isLive: (w: NodeWrapper): boolean => nodes.get(w.id) === w,
    /** Live and leaving: every wrapper whose def has not been released. */
    allNodes: () => [...nodes.values(), ...leaving],
    /** The live nodes and the edges a caller can see, by id, for `validatePatches`. */
    view: (): GraphView => viewOf(ctx, nodes, edges, fade()),
    /** An edge is fading in or out or waiting to be wired, or a replaced def is fading out. */
    busy: () =>
      edges.some((e) => e.state !== 'open' || e.fader!.opening()) ||
      [...nodes.values(), ...leaving].some((w) => w.outgoing.size > 0),
    add(id: string, def: GraphNodeDef): void {
      if (nodes.has(id)) throw duplicateNode(id);
      checkFree(id, def);
      checkAttach(ctx, id, def);
      const w = createWrapper(ctx, timers, id, def);
      nodes.set(id, w);
      deps.onAdd(w);
    },
    remove(id: string): void {
      const w = nodes.get(id);
      if (!w) return;
      nodes.delete(id);
      leaving.add(w);
      // At a zero fade each close sweeps at once, and a sweep can throw: every edge still closes, and the sweep runs.
      runEach([
        () => runEach(edges.filter((x) => touches(x, w)), close),
        sweep,
      ], (step) => step());
    },
    /** Crossfade `id` into `def`; edges into a port `def` lacks close with it. */
    replace(id: string, def: GraphNodeDef): void {
      const w = live(id);
      checkFree(id, def);
      checkAttach(ctx, id, def);
      try {
        replaceDef(ctx, timers, w, def, fade(), {
          start: () => deps.onAdd(w),
          retirePorts: (ports) => {
            if (ports.length === 0) return;
            const retiring: Edge[] = [];
            for (const e of edges.filter((x) => x.to === w && ports.includes(x.port))) {
              if (e.state === 'deferred') drop(edges, e);
              else if (e.state === 'open') {
                e.state = 'closing';
                retiring.push(e);
              }
            }
            if (retiring.length === 0) return;
            return () => {
              try {
                runEach(retiring, (e) => {
                  drop(edges, e);
                  e.fader?.cut();
                });
              } finally {
                sweep();
              }
            };
          },
          onSettle: deps.onSettle,
        });
      } finally {
        deps.onSettle();
      }
    },
    connect(from: string, to: GraphTarget): void {
      const w = live(from);
      const [tw, port] = target(live, to);
      if (findLive(edges, w, tw, port)) return;
      if (tw && reaches(edges, tw, w, logical)) {
        throw closesCycle(from, tw.id);
      }
      const e: Edge = { from: w, to: tw, port, state: 'deferred', fader: null };
      edges.push(e);
      if (!blocked(edges, e)) wire(e);
    },
    disconnect(from: string, to: GraphTarget): void {
      const w = nodes.get(from);
      const tw = 'output' in to ? null : nodes.get(to.node);
      if (!w || tw === undefined) return;
      const e = findLive(edges, w, tw, 'output' in to ? '' : to.port);
      if (!e) return;
      close(e);
      deps.onSettle();
    },
    set(id: string, param: string, value: number, rampMs?: number): void {
      const w = live(id);
      const def = w.run.def;
      const write = getOwn(def.params, param);
      if (!write) throw noParam(id, param);
      write.call(def.params, value, checkedRamp(def, param, value, rampMs, rampMs ?? fade()));
    },
    /** Cut every edge, canceling its close, then release every def. */
    dispose(): void {
      for (const e of edges.splice(0)) e.fader?.cut();
      const all = [...nodes.values(), ...leaving];
      nodes.clear();
      leaving.clear();
      runEach(all, (w) => releaseWrapper(w, ctx.currentTime));
    },
  };
}
