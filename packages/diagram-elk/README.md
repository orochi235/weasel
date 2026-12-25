# @weasel-js/diagram-elk

Lays a `@weasel-js/diagram` graph out with [ELK](https://eclipse.dev/elk/), the
Eclipse Layout Kernel, through [elkjs](https://github.com/kieler/elkjs), and
answers with the diagram package's own `LayoutPlan`, so the result is applied
the way `layered` or `tree` is. ELK places ports, edge labels and nested clusters
well; use it to lay a diagram out from a `DiagramView`, to lay a generated
diagram out once, or to check one of the diagram package's layouts against it.

Part of [weasel](https://github.com/orochi235/weasel), a domain-agnostic
scene-graph engine for React. See the
[API reference](https://orochi235.github.io/weasel/#pkg/diagram-elk).

```sh
npm install @weasel-js/diagram-elk
```

## Laying a diagram out

On a `DiagramView`, hand `elkPlanner` to `layout()`. The view eases to ELK's
answer the way it eases to `layered`'s and reports the moves, routes and ports
to `onMove`; a drag or another `layout()` call before ELK answers drops the
answer, and an ELK failure goes to the view's `live.onError`.
`elkPlanner`'s options go over the view's `live.layout` options.

```tsx
import { elkPlanner } from '@weasel-js/diagram-elk';

const elk = elkPlanner({ direction: 'right' });
view.current?.layout(elk);
```

`useLiveLayout` takes the same planner as its `algorithm`. To lay a scene out
once, without a view:

```ts
import { applyLayout, buildGraph, routesOf } from '@weasel-js/diagram';
import { elkPlan } from '@weasel-js/diagram-elk';

const graph = buildGraph(source);
const plan = await elkPlan(graph, { direction: 'right', nodeGap: 32 });
applyLayout(scene, plan.moves, { routes: routesOf(graph, plan) });
```

ELK answers asynchronously, so `elkPlan` returns a promise and is not a
`LayoutFn`; `elkPlanner` wraps it as a `LayoutPlanner`, which a live run asks
once and eases to.

What goes in, and how ELK reads it:

| Diagram | ELK |
| --- | --- |
| A participant | A node of its own size, grown by its `margin`. |
| A port an edge names | A fixed port where the diagram draws it, cast onto the node's outline. A port with `sites` takes the place facing where its edge goes: ELK runs once with that end free to meet the node, then again with it fixed at the place the first run's route faces. A graph with no such port runs once. |
| A cluster | A compound node, nested the way the clusters nest, padded by its `inset`. `minWidth` is its minimum width. |
| An edge to or from a cluster | One edge to the compound node, not one per member. |
| An edge label's room | An edge label of that size, its room centered on its wire. One with an `offset` gets room wide enough for the label that far off on either side. |
| `direction`, `nodeGap`, `rankGap` | `elk.direction`, `elk.spacing.nodeNode`, `elk.layered.spacing.nodeNodeBetweenLayers`, the gaps set on every cluster too. |
| `order`, `chain`, `chainSide`, `grid` | Not taken; ELK orders ranks itself, and takes no grid. |
| A reordering cluster's member order (`GraphCluster.ordered`) | The compound node's children in that order, kept in it within each rank by ELK's crossing minimization: by semi-interactive positions when every level is laid out at once (the default), and by node model order, forced on, when clusters are laid out separately. Nodes outside every ordered cluster stay free to reorder. |

What comes back, beyond a `LayoutPlan`'s `moves`, `waypoints` and `labels`:

| Field | What it holds |
| --- | --- |
| `ports` | For each edge, the port it leaves and arrives by, at a node or at a cluster's box as the diagram derives it from its members: the one it names, or else the declared port on the face ELK's route meets, nearest where it meets it. With no port on that face, the route goes around the box to the nearest one. |
| `routes` | Each routed edge end to end, ending on those ports where the node will stand, so it is the line the applied plan draws. An orthogonal route stays orthogonal. `waypoints` is the same route without its two ends. |
| `clusters` | Each cluster's box as ELK sized it. Nothing writes these, since the diagram derives a cluster's box from its members. |
| `unheld` | Pinned nodes ELK put somewhere else. The layout is translated so the first pin stays where it is; ELK cannot be told about the rest. An edge at one, or at a cluster holding one, gets no route, label point or port back. |

An edge the author routed (`GraphEdge.authored`) still shapes the layout but
gets no route back, and no room for its label. Anything else ELK takes goes in `elkOptions`, applied
over the options derived from the rest:

```ts
await elkPlan(graph, { elkOptions: { 'elk.algorithm': 'mrtree' } });
```

## Size, and where it runs

elkjs 0.12.1's bundled build, `elkjs/lib/elk.bundled.js`, is 1,646,241 bytes:
477,152 gzipped at level 9 and 356,421 under brotli. This package imports it
dynamically on the first layout, so a bundler splits it into a chunk of its own
that loads only when a layout runs. The adapter itself is about 10 KB.

The bundled build runs on the calling thread. To keep a large layout off it,
construct elkjs on its web worker and pass that in:

```ts
import ELK from 'elkjs/lib/elk-api.js';

const elk = new ELK({ workerUrl: new URL('elkjs/lib/elk-worker.min.js', import.meta.url).href });
await elkPlan(graph, { elk });
```

## License

This package is MIT. elkjs, which it depends on, is EPL-2.0 OR
GPL-3.0-or-later.
