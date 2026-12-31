/**
 * Scene mutations against tree depth, and `renderOrder()` against node count.
 *
 * Every mutation on a `Scene` is routed through the history engine, so what
 * these measure is "one undoable step", not a bare `Map.set`.
 *
 * Mutating benchmarks are pinned to an explicit iteration count rather than
 * tinybench's default "run for 500ms": `add` grows the scene it is measuring,
 * and an open-ended run would measure a scene of unknowable size.
 * `historyLimit` is likewise small, so the undo log does not become the thing
 * under test.
 */
import { group } from './group';
import type { NodeId } from '@weasel-js/routing';
import type { LayoutStrategy } from '@weasel-js/core';
import { tileGrid } from '@weasel-js/guides';
import { containerChain, deepScene, emptyScene, layeredScene, type BenchScene } from './fixtures';

const DEPTHS = [0, 4, 16];
const NODE_COUNTS = [100, 1000, 10000];
const LAYER_COUNTS = [1, 4, 16, 64];
const POSE = { x: 1, y: 2, width: 3, height: 4 };

/** Bounded run: N timed iterations, no wall-clock floor. These ops are
 *  sub-microsecond, so the count has to be high enough that timer resolution
 *  and JIT warmup are not what is being reported. */
const FIXED = { time: 0, iterations: 20000, warmupTime: 0, warmupIterations: 2000 };

function chainAt(depth: number): { scene: BenchScene; parent: NodeId | null } {
  const scene = emptyScene(2);
  return { scene, parent: containerChain(scene, depth) };
}

group('scene.add — leaf, by tree depth', (bench) => {
  for (const depth of DEPTHS) {
    const { scene, parent } = chainAt(depth);
    bench(`depth ${depth}`, () => {
      scene.add({
        kind: 'mark', layer: 'main', pose: POSE, data: { n: 0 },
        ...(parent !== null ? { parent } : {}),
      });
    });
  }
}, FIXED);

group('scene.add + scene.remove — round trip, by tree depth', (bench) => {
  // Paired so the scene stays the same size across iterations.
  for (const depth of DEPTHS) {
    const { scene, parent } = chainAt(depth);
    bench(`depth ${depth}`, () => {
      const id = scene.add({
        kind: 'mark', layer: 'main', pose: POSE, data: { n: 0 },
        ...(parent !== null ? { parent } : {}),
      });
      scene.remove(id);
    });
  }
}, FIXED);

group('scene.setPose — by tree depth', (bench) => {
  for (const depth of DEPTHS) {
    const { scene, parent } = chainAt(depth);
    const id = scene.add({
      kind: 'mark', layer: 'main', pose: POSE, data: { n: 0 },
      ...(parent !== null ? { parent } : {}),
    });
    let i = 0;
    bench(`depth ${depth}`, () => {
      scene.setPose(id, { x: i++, y: 0, width: 3, height: 4 });
    });
  }
}, FIXED);

/**
 * The three ways a 60 Hz loop can move a node, against each other. The
 * bare-allocation row prices the fresh pose object `setPose` demands per node
 * per frame, apart from `setPose` itself.
 */
group('per-frame pose write — one node, three paths', (bench) => {
  const scene = emptyScene(60);
  const id = scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 0 } });

  let i = 0;
  bench('setPose, fresh object — records a step', () => {
    scene.setPose(id, { x: i++, y: 0, width: 3, height: 4 });
  });

  const entry = { pose: { x: 0, y: 0, width: 3, height: 4 } };
  scene.overrides.set(id, entry);
  bench('override, mutated in place — records nothing', () => {
    entry.pose.x = i++;
    scene.overrides.commit();
  });

  // No scene at all.
  const sink: { x: number; y: number; width: number; height: number }[] = [];
  bench('the pose object alone', () => {
    sink[0] = { x: i++, y: 0, width: 3, height: 4 };
  });
}, FIXED);

group('per-frame pose write — setPose, untracked', (bench) => {
  // The document write a simulation makes: same `setPose`, nothing recorded.
  const scene = emptyScene(60);
  const id = scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 0 } });
  let i = 0;
  bench('setPose inside untracked — records nothing', () => {
    scene.untracked(() => scene.setPose(id, { x: i++, y: 0, width: 3, height: 4 }));
  });
}, FIXED);

group('scene.setPose — 10k-node scene, one node', (bench) => {
  // Isolates "does scene size cost anything per mutation" from tree depth.
  const scene = deepScene(10000, 0);
  const id = [...scene.renderOrder()][0];
  let i = 0;
  bench('10000 nodes', () => {
    scene.setPose(id, { x: i++, y: 0, width: 3, height: 4 });
  });
}, FIXED);

group('renderOrder — flat scene, fully drained', (bench) => {
  for (const n of NODE_COUNTS) {
    const scene = deepScene(n, 0);
    bench(`${n} nodes`, () => {
      let c = 0;
      for (const _ of scene.renderOrder()) c++;
      if (c !== n) throw new Error(`renderOrder yielded ${c}, expected ${n}`);
    });
  }
});

group('renderOrder — 10k nodes, by layer count', (bench) => {
  // The other renderOrder benchmarks use a one-layer fixture, which hides any
  // per-layer term. Node count is fixed here so only the layer axis moves.
  for (const layers of LAYER_COUNTS) {
    const scene = layeredScene(10000, layers);
    bench(`${layers} layers`, () => {
      let c = 0;
      for (const _ of scene.renderOrder()) c++;
      if (c !== 10000) throw new Error(`renderOrder yielded ${c}, expected 10000`);
    });
  }
});

group('renderOrder — 1000 leaves under a container chain', (bench) => {
  for (const depth of DEPTHS) {
    const scene = deepScene(1000, depth);
    const expected = 1000 + depth;
    bench(`depth ${depth}`, () => {
      let c = 0;
      for (const _ of scene.renderOrder()) c++;
      if (c !== expected) throw new Error(`renderOrder yielded ${c}, expected ${expected}`);
    });
  }
});

/**
 * Both walks are cached until something structural moves, so the three groups
 * above report a **cached** read — the array is built once and the timed body
 * only drains it. This group separates the two costs: both benches iterate the
 * same 10,000 ids, and the second has its cache invalidated by an untimed layer
 * reorder before every iteration.
 */
group('renderOrder — cached repeat vs cold rebuild (10k nodes, 4 layers)', (bench) => {
  const scene = layeredScene(10000, 4);
  const drain = (): void => {
    let c = 0;
    for (const _ of scene.renderOrder()) c++;
    if (c !== 10000) throw new Error(`renderOrder yielded ${c}, expected 10000`);
  };
  // One layer, bounced between the first two slots. Alternating *which* layer
  // moves would put a layer where it already is; `moveLayer` returns early on
  // that, leaving the cache valid and the "cold" walk measuring a cache hit.
  let slot = 0;
  const reorderLayers = (): void => {
    slot = slot === 0 ? 1 : 0;
    scene.moveLayer('L0', slot);
  };

  bench('drain — cached', drain);
  bench('drain — cold, after a layer reorder', { beforeEach: reorderLayers }, drain);
});

// Resolving ids back to nodes is what `renderOrderNodes()` exists to avoid.
// Every adapter's `getNodes` runs this on the render path, once a frame.
group('renderOrder → nodes vs renderOrderNodes', (bench) => {
  for (const n of NODE_COUNTS) {
    const scene = deepScene(n, 0);
    bench(`${n} nodes — via renderOrder + get`, () => {
      const out: unknown[] = [];
      for (const id of scene.renderOrder()) {
        const node = scene.get(id);
        if (node) out.push(node);
      }
      if (out.length !== n) throw new Error(`got ${out.length}, expected ${n}`);
    });
    bench(`${n} nodes — via renderOrderNodes`, () => {
      const out = [...scene.renderOrderNodes()];
      if (out.length !== n) throw new Error(`got ${out.length}, expected ${n}`);
    });
  }
});

/** Children stacked top to bottom in child order, each as wide as the container, so a resize moves every one. */
const stack: LayoutStrategy<unknown> = {
  snap: { pickTarget: () => null },
  getDropTargets: () => [],
  reflowPoses: () => new Map(),
  commitDrop: () => [],
  childPoses: (container, children) => new Map(children.map((c, i) => [c.id, {
    x: container.bounds.x, y: container.bounds.y + i * 10, width: container.bounds.width, height: 10,
  }])),
};

/** Each count with its run: a pass over 1000 children writes 1000 poses, so it takes milliseconds and runs a fixed
 *  few hundred times; one over 10 takes tens of microseconds and runs enough times to read a few percent. */
const LAYOUT_RUNS = [
  { n: 10, run: { time: 0, iterations: 5000, warmupTime: 0, warmupIterations: 500 } },
  { n: 1000, run: { time: 0, iterations: 300, warmupTime: 0, warmupIterations: 30 } },
];

/**
 * Edits in a scene that declares a layout, which opens the arrival window on every edit: a node outside any
 * container posed (the plain edit path), a container's child posed (the pass rearranges the container), and the
 * container resized with a child posed in one batch (the pass reads the children against the old bounds).
 */
function layoutGroup(title: string, layoutFor: (n: number) => LayoutStrategy<unknown>): void {
  for (const { n, run } of LAYOUT_RUNS) group(`${title}, ${n} children`, (bench) => {
    const scene = emptyScene(4);
    const box = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 1000, height: 10 * n }, data: { n: 0 }, layout: layoutFor(n) });
    const kids = Array.from({ length: n }, (_, i) => scene.add({
      kind: 'mark', layer: 'main', pose: { x: 0, y: i * 10, width: 1000, height: 10 }, data: { n: i }, parent: box,
    }));
    const loose = scene.add({ kind: 'mark', layer: 'main', pose: POSE, data: { n: 0 } });
    let i = 0;
    bench(`${n} children — a node outside it posed`, () => {
      scene.setPose(loose, { x: i++, y: 0, width: 3, height: 4 });
    });
    bench(`${n} children — a child posed`, () => {
      scene.setPose(kids[0]!, { x: 0, y: 5 + (i++ % 2), width: 1000, height: 10 });
    });
    bench(`${n} children — resized and a child posed, one batch`, () => {
      const width = i++ % 2 === 0 ? 900 : 1000;
      scene.batch('resize and pose', () => {
        scene.setPose(box, { x: 0, y: 0, width, height: 10 * n });
        scene.setPose(kids[0]!, { x: 0, y: 5, width, height: 10 });
      });
    });
  }, run);
}

layoutGroup('layout container edits — a stack layout', () => stack);
layoutGroup('layout container edits — tileGrid', (n) => tileGrid({ cols: Math.ceil(Math.sqrt(n)), rows: Math.ceil(Math.sqrt(n)) }));
