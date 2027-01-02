---
packages: [simulation]
---

# 8.8 Simulation

A **simulation** moves a set of nodes under forces until they come to rest: a force-directed layout, or motion
that is physical enough to read as such. weasel's is an integrator and nothing else. It owns no clock, no scene,
and no forces of its own: `tick()` is the only thing that moves a node, the forces are functions in d3-force's
protocol, and the host decides what the nodes' positions mean for its scene. A hook runs the integrator on a frame
loop or on a clock.

| Import | Carries | Needs |
|---|---|---|
| `@weasel-js/simulation` | `createSimulation`; `DEFAULT_ALPHA_DECAY`, `DEFAULT_ALPHA_MIN`, `DEFAULT_VELOCITY_DECAY`, and `SIMULATION_AXES`; and the types `Simulation`, `RunningSimulation`, `SimulationNode`, `SimulationForce`, `SimulationAxis`, `SimulationDimensions`, `SimulationOptions`, and `UseSimulationOptions`. | No React and no DOM. |
| `@weasel-js/simulation/react` | `useSimulation` and `UseSimulationOptions`. | React (`>=18`), an optional peer the root entry does not need. |

The package depends on `@weasel-js/clock`, `@weasel-js/geom`, and `@weasel-js/react`, each pinned exactly. d3-force
is neither a dependency nor a peer: a host that wants d3's forces installs d3-force itself and passes them in. The
manifest's `weasel.tier` is `other`.

Neighbors: the clock a simulation can step on is [§8.1](01-clocks.md), and the animator, which plays tweens and
springs rather than integrating forces, is [§8.2](02-the-animator.md). Writing positions into a scene for a frame
is [§3.15](../03-the-scene/15-overrides.md), committing them is [§3.12](../03-the-scene/12-changing-a-scene.md), and
the one history entry a settle should make is [§3.13](../03-the-scene/13-history-on-a-scene.md). Pose runs and
other ways of animating a scene are [§8.5](05-animating-a-scene.md); binding data to a scene's leaves, which a
simulation often feeds, is [§8.9](09-data-joins.md). A node holds plain `x`, `y`, and `z`
fields, not the vector types of [§2.1](../02-foundations/01-geometry.md).

## Nodes

`SimulationNode` is d3-force's node shape, and d3-force-3d's in three dimensions, so their forces read and write
it untranslated. Consumers extend it with fields of their own.

| Field | Meaning |
|---|---|
| `x`, `y` | Position. Required. |
| `z` | Position in depth. Read and moved only by a simulation of three `dimensions`. |
| `vx`, `vy`, `vz` | Velocity, in position units per tick. |
| `fx`, `fy`, `fz` | A pin, `number | null`. While non-null the integrator holds that axis: a finite pin sets the position to it, a non-finite pin holds the position where it stands, and either zeroes the velocity. |
| `index` | The node's index in the array, written when the nodes are primed. `forceLink` and other forces address nodes by it. |

**Priming.** `createSimulation`, and `setNodes` after it, prime every node in place, along the axes the simulation
runs: `index` is set; a finite pin moves the position onto it; a position that is unset (`null`, `undefined`, or
`NaN`) takes d3's placement for the `i`th node; and an unset velocity becomes 0. The placement is a phyllotaxis
spiral of radius 10: `10 * i` along x in one dimension, `10 * sqrt(0.5 + i)` at angle `i * π(3 − √5)` in two,
and a spiral on `cbrt(0.5 + i)` in three. A force's `n.vx += …` therefore never meets an undefined field.

### Axes

`SIMULATION_AXES` is the frozen list of `SimulationAxis` records, `{ position, velocity, pin }`, naming each axis's
fields: x (`x`, `vx`, `fx`), then y, then z. A simulation of `n` dimensions runs along the first `n`.
`SimulationDimensions` is `1 | 2 | 3`.

## `createSimulation`

```ts
createSimulation<TNode extends SimulationNode>(opts: SimulationOptions<TNode>): Simulation<TNode>
```

Makes a simulation with no clock: nothing moves until `tick()`. It primes the nodes, then calls each force's
`initialize`.

### `SimulationOptions`

| Option | Default | Meaning |
|---|---|---|
| `nodes` | required | The node array. Held, not copied, and mutated in place. |
| `forces` | `[]` | The forces applied each tick, in order. The list is copied. |
| `alpha` | `1` | The starting **alpha**, the temperature that scales every force and decays toward `alphaTarget`. |
| `alphaMin` | `DEFAULT_ALPHA_MIN`, `0.001` | The settle threshold. Below it, a running loop stops. |
| `alphaDecay` | `DEFAULT_ALPHA_DECAY`, `1 − 0.001^(1/300)` (about 0.0228) | The fraction of the gap to `alphaTarget` that alpha closes each tick. The default takes alpha from 1 to 0.001 in 300 ticks. |
| `alphaTarget` | `0` | Where alpha decays to. Above `alphaMin`, it keeps the simulation warm, as during a drag. |
| `velocityDecay` | `DEFAULT_VELOCITY_DECAY`, `0.4` | Friction: the fraction of velocity shed each tick. Higher settles sooner and overshoots less. |
| `dimensions` | `2` | How many of `SIMULATION_AXES` the integrator moves nodes along. |
| `random` | `Math.random` | Handed to each force's `initialize`. Pass a seeded source to make a run reproducible. |

`createSimulation` throws a `RangeError` when `alpha`, `alphaMin`, `alphaDecay`, `alphaTarget`, or `velocityDecay`
is not a finite number, and when `dimensions` is not 1, 2, or 3.

### `Simulation`

| Member | Meaning |
|---|---|
| `nodes` | The node array it holds, read-only as a property. |
| `dimensions` | As created; fixed for the simulation's life. |
| `setNodes(nodes)` | Takes a new array, primes it, and calls every force's `initialize` on it. Returns the simulation. |
| `setForces(forces)` | Installs a copy of `forces`. Only a force not already installed has `initialize` called; one kept from the old list is not initialized again. Returns the simulation. |
| `alpha()`, `alpha(v)` | Reads alpha, or sets it and returns the simulation. |
| `alphaTarget()`, `alphaTarget(v)` | The same for the target. |
| `alphaDecay()`, `alphaDecay(v)` | The same for the decay rate. |
| `alphaMin()`, `alphaMin(v)` | The same for the threshold. |
| `velocityDecay()`, `velocityDecay(v)` | The same for friction. |
| `tick(iterations = 1)` | Runs `iterations` steps at once. A fraction runs up to the next whole step, and zero or less runs none. Returns the simulation. |
| `isSettled()` | Alpha is below `alphaMin` and `alphaTarget` is too, so alpha cannot climb back over the threshold by itself. |

Every setter, and `tick`'s count, throws a `RangeError` on a value that is not a finite number.

### One step

Each step does three things, in this order:

1. **Cool.** Alpha moves toward `alphaTarget` by `alphaDecay` of the gap, the rate clamped to 0..1, and never
   overshoots the target.
2. **Apply forces.** Each force is called with the new alpha, in list order, and adds to the nodes' velocities.
3. **Integrate.** On each axis the simulation runs, an unpinned node's velocity is multiplied by
   `1 − velocityDecay` and added to its position; a pinned axis is held at its pin with velocity 0.

This is semi-implicit Euler, the step d3-force takes. A velocity or position that comes out non-finite, from a force that
overflows or two nodes exactly coincident, is set to 0 rather than reaching the renderer.

## Forces

```ts
interface SimulationForce<TNode extends SimulationNode = SimulationNode> {
  (alpha: number): void;
  initialize?(nodes: TNode[], random?: () => number, dimensions?: SimulationDimensions): void;
}
```

This is d3-force's force protocol, unchanged, so d3-force's bundled forces (`forceManyBody`, `forceLink`,
`forceCenter`, `forceCollide`, and the rest) are passed in as they are. A force is called once a step with the
current alpha and mutates the nodes' velocities. `initialize` is its setup, such as resolving link endpoints; it
is called with the nodes, the simulation's `random`, and its `dimensions`, as d3-force-3d passes them, so
d3-force-3d's forces drop in the same way at three dimensions. Write a custom force to the same protocol rather
than a signature of its own.

## Alpha, settling, and reheating

Alpha falls geometrically toward `alphaTarget`. With the defaults it crosses `alphaMin` after 300 ticks and the
layout counts as settled.

- **Settled is two conditions.** `isSettled()` needs alpha and `alphaTarget` both below `alphaMin`. A running loop
  stops on alpha alone; see below.
- **Reheating** restarts motion after the nodes have been disturbed, as when a user drags one. Raise alpha
  (`alpha(1)`), or raise `alphaTarget` for as long as the disturbance lasts and drop it back to 0 afterward. A
  settled simulation otherwise stays settled.
- **A pin is the drag.** Setting a node's `fx` and `fy` each move holds it where the pointer is while the rest of
  the layout responds; clearing them to `null` releases it.

## The kit does not write to the scene

A simulation holds its own node array and never touches a scene or an adapter. What a position means for the
host's scene is the host's call:

- **Each step**, `onTick(nodes)` fires and the host shows the positions for that frame, typically as overrides
  ([§3.15](../03-the-scene/15-overrides.md)), which are not document state.
- **When it settles**, `onEnd` fires once and the host commits the positions in one batch
  ([§3.12](../03-the-scene/12-changing-a-scene.md#batches)), so the whole relaxation is one undo entry
  ([§3.13](../03-the-scene/13-history-on-a-scene.md)) rather than one per frame. It can commit on a user action
  instead.

The force-graph demo does both: `syncGraphPoses` mutates one override entry per node and calls
`scene.overrides.commit()` each tick, and `bakeGraphPoses` writes every pose inside `scene.batch('settle', …)` and
then clears the simulation's overrides (`apps/site/demos/forceGraph/overrides.ts`).

A host that wants the whole relaxation at once, for a layout pass or a pre-warm, skips the loop: it runs
`createSimulation(…).tick(n)` and reads the nodes. Diagram's `force` layout does this
([§10.3](../10-other-spaces/03-diagrams.md)).

## `useSimulation` { .react }

```ts
useSimulation<TNode extends SimulationNode>(opts: UseSimulationOptions<TNode>): RunningSimulation<TNode>
```

`createSimulation`'s integrator on a frame loop, or stepped by a clock. It returns a `RunningSimulation`, the
`Simulation` members plus the loop's.

### `UseSimulationOptions`

Everything in `SimulationOptions`, plus:

| Option | Default | Meaning |
|---|---|---|
| `onTick` | none | `(nodes) => void`, after each step the loop runs. |
| `onEnd` | none | `() => void`, once when alpha falls below `alphaMin` and the loop stops, whatever `alphaTarget` is, as d3-force's `end` event. |
| `clock` | none | A `ClockHandle` ([§8.1](01-clocks.md)) to step on instead of a frame loop of its own. See "On a clock". |
| `requestFrame`, `cancelFrame` | `requestAnimationFrame` | Frame scheduling, for tests. |

**Read once, at mount.** `nodes`, `forces`, and the cooling options go to `createSimulation` on the first render;
a later render's values are ignored. Change a running simulation through the handle (`setNodes`, `setForces`,
`alphaTarget(…)`). `onTick`, `onEnd`, and `clock` are read live.

### `RunningSimulation`

The handle's identity is stable for the component's life. Its members are `Simulation`'s, with these differences:

| Member | Meaning |
|---|---|
| `restart()` | Starts the loop again, or stepping on the clock. If alpha is below `alphaMin`, sets it to 1 first. Arms `onEnd` to fire again. |
| `stop()` | Stops the loop, or stepping on the clock. Leaves alpha alone. |
| `alpha(v)` | Also arms `onEnd` again when `v` is at or above `alphaMin`. |
| `alphaTarget(v)` | Also arms `onEnd` again when `v` is above 0. |
| `tick(n)` | Steps synchronously, as on `Simulation`, and fires neither `onTick` nor `onEnd`. |

Rules that bite:

- **Raising alpha does not restart a stopped loop.** Once the loop has stopped, `alpha(1)` or `alphaTarget(0.3)`
  changes the value and nothing moves until `restart()`. Chain them: `sim.alphaTarget(0.3).restart()`.
- **The loop stops on alpha, not on `isSettled()`.** After each step, `onTick` fires; then, if alpha is below
  `alphaMin`, the loop stops and `onEnd` fires, once until something re-arms it.
- **It starts on mount**, in a layout effect, so a host's own layout effect can already `stop()` it, and it starts
  again on StrictMode's simulated remount. Unmounting stops it.

### On a frame loop

With no `clock`, the hook runs one step per frame on `useVisibleRaf`
([§4.4](../04-drawing/04-the-paint-loop.md#usevisibleraf)) in its `'update'` phase. The step is fixed rather than
timed, so a slow frame does not take a larger step, and a page that is hidden stops integrating and picks up where
it left off.

### On a clock

With `clock`, the simulation steps on the clock's frames, once per `step` ms of its time: the clock's own `step`,
else `1000 / 60`. The host's `useClockLoop` ([§8.1](01-clocks.md#useclockloop)) syncs the clock, so its
pause, rate, and visibility gating govern the simulation.

- **Declare the clock `seekable: false`.** A run is built up by stepping and cannot be unwound. Time the clock goes
  back, as on a `reset`, steps nothing and leaves the nodes where they are; the run carries on once the clock moves
  forward again.
- **A frame runs at most 64 steps** and forgives the rest of what it owes, so a seek forward or a stalled thread
  cannot hang the page.
- **Time spent stopped owes nothing.** `restart()` on a stopped simulation counts from where the clock stands.
- **A `step` that is not a positive finite number** gives one step per frame in which the clock moved forward.
  Changing `step` mid-run keeps the steps already taken.
- **Swapping the clock** keeps whether the simulation was running: a stopped one stays stopped.

## Read from

In `packages/simulation`: `package.json`, `README.md`, and in `src/`: `index.ts`, `react.ts`, `types.ts`,
`createSimulation.ts`, `clockSteps.ts`, `useSimulation.ts`, and `useSteps.ts`. Beside them: the commit lines of
`apps/site/demos/ForceGraphDemo.tsx` and `apps/site/demos/forceGraph/overrides.ts`, and the `force` layout's tick
in `packages/diagram/diagram/src/force.ts` (2026-12-13).
