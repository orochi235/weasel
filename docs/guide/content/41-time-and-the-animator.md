# 41. Time and the animator

Chapter 4 ran every frame loop behind `useVisibleRaf`, and Chapter 33's trials played on a clock. This chapter is
about values that change by themselves as time passes: a **clock**, which holds a run of time, and the
**animator**, which moves values toward where they are going on one frame loop. The animator's motion adds up: an
animation writes where it is going the moment it starts and shows only the distance it has left, so a second one
bends the first, a hold stands in for a value without writing it, and stopping an animation leaves the value where it stood.
The example leaves Stoat for a small app with no scene in it: a panel that eases open and folded, and a zoom readout
driven by a spring. Chapter 42 is a side example too, and moves nodes of a scene; Chapter 46 picks Stoat up again
where Chapter 40 left it.

```weasel-embed
chapter: 41
height: 300
```

Press the Motion panel's title and it eases open. Press it again before it is all the way open, and it turns back
from where it stands rather than starting over. Drag the Zoom slider and watch the two figures: Committed jumps to
the slider's value at once, and Shown follows on a spring. Open the panel, turn on Slow motion, drag the thumb to the
right end, and while Shown is still climbing, drag it back to the left: Shown keeps rising for a moment before it
turns, carried by the speed it had. Press Stop while it moves, and both figures settle on the same number, wherever
Shown had got to, or on the slider's end if it had sprung past it.

## A clock

A clock is a position, `elapsed` in milliseconds, moved by a signed `rate`. `createClock(spec)` from
`@weasel-js/clock` opens one from a declaration and answers a handle whose `clock` is the run itself. A rate of 0
holds it still, a negative rate plays it backward, `ramp(to, over)` moves the rate over real time, and `seek(ms)`
moves the position without running anything forward to meet it. A run is cut into **passes** of `duration` ms, and
`loop` says how many:

| `ClockSpec` field | Default | Meaning |
|---|---|---|
| `duration` | endless | ms per pass. |
| `loop` | `false` | Passes: `true` endless, `false` one, a number that many. |
| `rate` | `0` | The rate it opens at, so a clock opens paused unless told otherwise. |
| `origin` | `0` | The time `elapsed` 0 is shown as. |
| `seekable` | `true` | `false` for a clock whose state is built up by running, such as a simulation's. |

A run never wraps `elapsed`: a looping clock counts passes up instead, and **shown time** is the origin plus how far
the clock stands into its pass, so it shows the same span each time round. A clock does not move itself. A host
syncs it once a frame, and a **registry** of clocks (`createClockRegistry`) gives a host one loop for all of them:
`useClockLoop(registry)`, from `@weasel-js/clock/react`, runs on `useVisibleRaf` and sleeps once no clock would
change. A clock whose every registration names an element is skipped while none of those elements is in view, and
rebased when one comes back, so it resumes without a jump. Chapter 33's trial clock was one of these, made and
synced by the lab.

Whatever plays on a clock advances when the clock moves, so the clock's pause, rate, seeking, and gating govern it.
The animator is one such player. The example has no clock: its animator runs on a loop of its own, the default.
[Clocks](reference/08-motion/01-clocks.md) has the rest, including holds on a playhead and readings.

## The animator

`useAnimator()`, from `@weasel-js/animator/react`, makes the animator for a component. It owns every animation
started on it, and one frame loop advances them together. That loop is `useVisibleRaf`'s, in its update phase, so
it stops while the page is hidden and charges the hidden time to no animation. It names no element, so unlike a
canvas it does not stop when scrolled out of view; an animator given a `clock` is gated as that clock is. It sleeps
while nothing changes, and everything still running is canceled when the component unmounts.
`createHostedAnimator` is the same animator on frames the caller runs, with no React.

The example makes one animator for everything that moves in it, and hands it to the panel and the readout:

```tsx
--8<-- "stoat/src/steps/41-motion/Motion.tsx:motion-app"
```

Slow motion is `setTimeScale`, which multiplies the rate of every animation the animator runs; each animation's
handle has a scale of its own that multiplies on top. A scale below 0 plays animations backward: a tween ends back
at its start, a spring where it started, and a loop at the start of its first pass. `pause()` and `resume()`
freeze and release the whole animator, and `cancelKey`, `pauseKey`, and `isActive` reach the animations started
under one key. [The animator](reference/08-motion/02-the-animator.md#the-frame-loop) has the order of a frame and
the rest of the controls.

## Primitives

Each primitive starts one animation and answers an `AnimationHandle` to cancel, pause, or rescale it. A value can be
a number, an array of numbers, or a plain object whose fields are numbers.

| Primitive | Moves | Ends |
|---|---|---|
| `tween` | From `from` to `to` over `ms`, shaped by an `easing` | After `ms`, on exactly `to` |
| `spring` | Toward `to`, from a `velocity`, by `stiffness`, `damping`, and `mass` or a named `preset` | When it settles on `to` |
| `decay` | From `from` at `velocity`, slowing by `friction` each second | When its speed drops under `threshold` |
| `physics` | A spring and a coast as one; its handle's `setTarget` and `setVelocity` change it mid-flight | When it settles |
| `loop` | One child animation after another, started by a factory | After `count` passes |
| `stagger` | One animation per item, each started a delay after the last | When every item's has ended |

`tweenLoop` is `loop` over a tween, run forward, backward, or both by turns. A spring has no duration: it runs
until it lands, so it can start from any speed, which is why the readout uses one. The panel's motion has a set
length and a shape, which is a tween's job.

Each primitive takes its value in one of two forms. Given `onTick`, it hands each frame's value to that function and
writes nothing. Given a `target`, it moves the target, which is what the rest of this chapter is about. The example
uses the target forms of `tween` and `spring`. [Primitives](reference/08-motion/02-the-animator.md#primitives) has
every option, and `watch` and `live`, which observe what runs.

## Targets

A **target** is one value the animator moves, with two states. Its **committed** value is the one it rests at, read
with `get` and written with `set`. Its **shown** value is the committed value plus whatever its animations have left
to travel, handed to `show` once a frame while anything moves it. The readout's target keeps its committed value in
a local and passes both values to React state, so `StatRow` can draw them:

```ts
--8<-- "stoat/src/steps/41-motion/readout.ts:use-readout"
```

**Offsets add.** An animation on a target writes its destination through `set` as it starts, and from then on
carries an **offset**: the distance between what it shows and that destination, shrinking to nothing. The target
shows its committed value plus every running animation's offset. That is why Committed jumps the moment the slider
moves: it is the spring's destination, written before the spring has moved at all. And it is why animations on one
target combine. The panel's openness, 0 folded and 1 open, is a target the kit's `SidebarPanel` makes. It hands the
target to its `easeFold` with the end each fold goes to, and the example tweens it there with no key:

```tsx
--8<-- "stoat/src/steps/41-motion/Motion.tsx:ease-panel"
```

Press the title while it is opening, and the second tween writes 0 while the first is still carrying what it has left
toward 1. The panel shows both offsets, so it slows, turns, and folds, with no jump and no restart. A tween starts
from the committed value unless given `from`, so nothing jumps as it starts either.

**Interrupting.** The readout's springs hold a `cancelKey`, one per readout, so a second readout on the same
animator would leave this one's springs alone. A new animation started with a key that a running one
holds interrupts it: the older one writes where it stood as its committed value and is retired, and the newer one
starts from the value on screen. A spring that interrupts another on the same target, given no `velocity` of its
own, also starts at the velocity it interrupted, so dragging the slider mid-flight bends the readout's path rather
than stopping it dead. A tween carries no velocity.

| | The panel | The readout |
|---|---|---|
| Primitive | `tween`, 320 ms, eased in and out | `spring`, with the preset picked in the panel |
| `cancelKey` | None | One per readout, made from `useId` |
| A second animation started mid-flight | Adds: the first runs out what it has left, and the motion bends | Interrupts: the first stops where it stood, and the new spring takes its speed |

`interrupt: 'target'` interrupts only the key's holders on the same target, so independent targets can share a key,
and `interrupt: false` takes the key and adds. `checkTargetTween` and `checkTargetSpring` refuse the options a
target would refuse, without starting anything, for code that records the move elsewhere first.
[Targets and holds](reference/08-motion/03-targets-and-holds.md#offsets-add) has the arithmetic, including angles,
which go the short way round.

## Holds

A **hold** shows a value on a target in place of its committed one until it is released. `animator.hold({ target,
value })` answers a handle, and `value` may be a function, read each frame. A hold has a `weight` from 0 to 1, and
several holds on one target mix by weight as alternatives, unless one is `'replace'`, which covers those before it,
or `'add'`, which adds its value on top. `axes` holds part of a target, such as `['y']` of a point, and leaves the
rest to the committed value.

Because a destination is in the committed value already, a hold covers an animation's move to it: a hold at weight
1 hides the move, and one at weight `w` lets `1 - w` of it show. Releasing the hold commits what showed, so the
share of the move it covered goes with it. A coast, a push, or a tween's `from` offset is not in the committed value,
so it shows on top of every hold. The example has no hold;
[Holds](reference/08-motion/03-targets-and-holds.md#holds) has the folding rules.

## Leaving

Cancel, `cancelKey`, `cancelAll`, an interrupt, and `target.stop()` all write where the animation stood as the
committed value. What the animation had left to travel goes into that value, and the value on screen stays put. A
hold's `release()` does the same with what it showed. Stop in the example is `cancelKey` on the readout's own key, which is why
both figures land on one number. A spring stopped past an end of the slider is the exception to staying put: `stop`
then commits that end, since the slider cannot hold the value it had overshot to. Only `stop({ commit: false })`
and `release({ commit: false })` let a target fall back to the committed value it had, for code that has written
that value itself mid-flight.

## Many values

A target apiece costs a read apiece, which adds up for thousands of particles or dots. `createTargetTable({ axes
})` keeps many like values as rows of numbers in flat arrays: each row is a target that tweens, springs, coasts, and
holds like any other, and after each frame every row's shown value is in the table's `shown` array, filled in one
pass. `animator.holdRows` holds many rows at values and weights written into arrays, as one animation. The example
has two values and needs no table. [Target tables](reference/08-motion/03-targets-and-holds.md#target-tables) has the
members.

## Elements

`createElementTarget({ element, value, style })` is a target shown as an element's inline style: `style` turns a
value into CSS properties, and the target writes them each frame. It suits motion that a stylesheet can finish: write
a number from 0 to 1 as a custom property, and the stylesheet multiplies it into a width, a height, or a color. The
panel works the same way. Its target writes the openness on the panel as a custom property, and the kit's stylesheet
clips the body to that share of its height, so no component renders while the panel moves.

An animation on an element target given `compositor: 'auto'` may be handed to `Element.animate` and play on the
browser's compositor, off the main thread. It is handed off only where it runs alone on its target, has no `onTick`,
and its CSS names only `transform`, `translate`, `rotate`, `scale`, and `opacity`. A height is none of
those, so a target written as one stays on the main thread under `'auto'` and throws under `'require'`; a drawer that
slid in by `transform` could go. The default is `'off'`: a handed-off run is sampled whole before it starts, and past a few
thousand elements the compositor can be the slower path. [Element targets and the
compositor](reference/08-motion/03-targets-and-holds.md#element-targets-and-the-compositor) has the rules for a
hand-off and for taking a run back.

## The kernel underneath

The values move in **blits** (`@msb235/blits`), the animation kernel that weasel's timing is built on. A timing or
curve capability goes into blits first, and weasel carries it. Each tween and spring is a blits **voice**, cued on a
**mix** that sums every voice on one subject, so a target's offsets add inside blits. A spring's landing, its
velocity, and the hand-over of an interrupted spring's voices to the new one are blits' too, as are the easing
curves and a clock's time. Chapter 16's pan inertia is a blits glide too, run by the view rather than by an animator.

The animator keeps the rest: the table of animations with their ids, keys, and events, its own clock with its pause
and time scale, the frame loop, loops and staggers, and holds, though the weighted fold of a target's holds is a
blits role. The seam is the frame: weasel decides when frames happen, and blits answers what is due on each. [blits
underneath](reference/08-motion/02-the-animator.md#blits-underneath) lists which side owns what.

## The example

A side example is a small app of its own, so this one has no scene and no canvas: motion here is UI motion, with
the animator moving values the app owns. Chapter 42 hands the same animator a scene.

```tsx
--8<-- "stoat/src/steps/41-motion/Motion.tsx:motion-bars"
```

The kit's `SidebarPanel` folds at once unless given `easeFold`, which starts the animation of each fold. The panel
does the rest: it keeps its body mounted until the fold ends, makes it `inert` from the moment it starts to fold,
so nothing in it takes focus on the way, and folds at once for a reader who has asked for less motion. The readout
is the kit's `StatRow`, with the figure that changes every frame last, so it never pushes the other along. The seam
between the readout and the panel is a `ResizeHandle`, and its width reaches the stylesheet as a custom property,
as Chapter 37's seam did, and it goes no further than that chapter's `useSplit` lets it. A change of spring preset
applies to the next spring.

| File | Holds |
|---|---|
| `Motion.tsx` | The theme and the glyphs, the animator, the toolbar, the readout, the seam, and the panel with the tween that folds it. |
| `readout.ts` | The readout's target, and the spring and the cancel that move it. |
| `Motion.css` | The layout, in the theme's tokens. |

From step 36 it imports, unchanged, the glyphs from `icons.ts` and the theme from `theme.ts`. It keeps nothing
between visits, so the panel's width and its fold are state, not the preference Chapter 20 made Stoat's sidebar width.
It leaves out clocks, running backward, `decay`, `physics`, `loop`, `stagger`, holds, target tables, element targets
of its own, and the compositor, each taught above from the reference.

## Testing the step

```tsx
--8<-- "stoat/src/steps/41-motion/Motion.browser.test.tsx"
```

The first test presses the panel's title and reads its height until the fold is over, finding one between folded
and open on the way, then presses it again and waits for the body to go. The second moves the slider to its end,
finds Committed there at once, and waits for Shown to read 400 three times running, so an overshoot passing through
400 does not count. The third and fourth turn on slow motion so that a spring is still on its way when they act.
The third moves the slider back while Shown is climbing and finds the next value drawn higher still, not reset to
100 or jumped toward 25, then waits for 25. The fourth presses Stop mid-flight, lets the panel's tween run frames
on the same animator, and finds Shown where it was stopped, with Committed equal to it. The fifth stops a Wobbly
spring past each end of the slider and finds both figures at that end. The animator's own tests step time through
`useAnimator`'s `now` and `requestFrame` options, which the example does not take, so these run in real time and
assert direction and end states rather than durations. The last sends the seam to each end in a narrow frame and
finds the readout and the panel inside it. They run in a real browser because the panel's height is layout, which
jsdom does not do, and the animator needs real frames.
