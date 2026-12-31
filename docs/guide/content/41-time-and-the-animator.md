# 41. Time and the animator

So far a value has changed only when something wrote it: a drag, a command, an undo. This chapter is about values that
change by themselves as time passes. A **clock** holds a run of time, like the one Chapter 33's trials played on, and
an **animator** moves values toward where they are going, on one frame loop. Its motion adds up: an animation writes
where it is going the moment it starts and shows only the distance it has left, so a second one bends the first, and
stopping one leaves the value where it stood.

The example is a small app with no scene in it, since the animator needs none: a panel that eases open and folded, and
a zoom readout driven by a spring. Chapter 42 hands the same animator a scene, in a side example of its own; Chapter
46 picks Stoat up again where Chapter 40 left it.

```weasel-embed
chapter: 41
height: 300
```

Press the Motion panel's title and it eases open. Press it again before it is all the way open, and it turns back
from where it stands rather than starting over. Drag the Zoom slider and watch the two figures: Committed jumps to
the slider's value at once, and Shown follows on a spring.

Now open the panel, turn on Slow motion, and drag the thumb to the right end. While Shown is still climbing, drag it
back to the left: Shown keeps rising for a moment before it turns, carried by the speed it had. Press Stop while it
moves, and both figures settle on the number Shown had got to.

## A clock

A **clock** is a position, `elapsed` in milliseconds, moved by a signed `rate`. A rate of 0 holds it still, and a
negative rate plays it backward. `ramp(to, over)` moves the rate over real time, and `seek(ms)` moves the position
without running anything forward to meet it. `createClock(spec)`, from `@weasel-js/clock`, opens one from a declaration
and answers a handle whose `clock` is the run itself. A run is cut into **passes** of `duration` ms, and `loop` says
how many:

| `ClockSpec` field | Default | Meaning |
|---|---|---|
| `duration` | endless | ms per pass. |
| `loop` | `false` | Passes: `true` endless, `false` one, a number that many. |
| `rate` | `0` | The rate it opens at, so a clock opens paused unless told otherwise. |
| `origin` | `0` | The time `elapsed` 0 is shown as. |
| `seekable` | `true` | `false` for a clock whose state is built up by running, such as a simulation's. |

A run never wraps `elapsed`: a looping clock counts passes up instead. What it wraps is **shown time**, the origin plus
how far the clock stands into its pass, so a loop shows the same span each time round.

A clock does not move itself. A host syncs it once a frame, and a **registry** of clocks (`createClockRegistry`)
gives a host one loop for all of them: `useClockLoop(registry)`, from `@weasel-js/clock/react`, runs on Chapter 4's
`useVisibleRaf` and sleeps once no clock would change. Where every registration of a clock names an element, the
clock is skipped while none of those elements is in view, and resumes without a jump when one comes back. Chapter
33's trial clock was one of these, made and synced by the lab.

Whatever plays on a clock advances when the clock moves, so pausing, slowing, or seeking the clock does the same to it.
The animator can play on one, and by default runs on a loop of its own, as the example's does.
[Clocks](reference/08-motion/01-clocks.md) has the rest, including holds on a playhead and readings.

## The animator

`useAnimator()`, from `@weasel-js/animator/react`, makes the animator for a component. It owns every animation
started on it, and one frame loop advances them together. The loop sleeps while nothing changes, and everything still
running is canceled when the component unmounts. It is a `useVisibleRaf` loop, so it stops while the page is hidden and
charges the hidden time to no animation. It names no element, though, so unlike a canvas it does not stop when scrolled
out of view; an animator given a `clock` stops when that clock does. `createHostedAnimator` is the same animator on
frames the caller runs, with no React.

The example makes one animator for everything that moves in it:

```tsx
--8<-- "stoat/src/steps/41-motion/Motion.tsx:motion-app"
```

Slow motion is `setTimeScale`, which multiplies the rate of every animation the animator runs. A scale below 0
plays them backward, until each ends back where it started. `pause()` and `resume()` freeze and release the whole
animator, and `cancelKey`, `pauseKey`, and `isActive` reach the animations started under one key.
[The animator](reference/08-motion/02-the-animator.md#the-frame-loop) has the order of a frame and the rest of the
controls.

## Primitives

An animation is started by calling one of the animator's **primitives**, which answers an `AnimationHandle` to cancel,
pause, or rescale that animation alone. A value can be a number, an array of numbers, or a plain object whose fields
are numbers.

| Primitive | Moves | Ends |
|---|---|---|
| `tween` | From `from` to `to` over `ms`, shaped by an `easing` | After `ms`, on exactly `to` |
| `spring` | Toward `to`, from a `velocity`, by `stiffness`, `damping`, and `mass` or a named `preset` | When it settles on `to` |
| `decay` | From `from` at `velocity`, slowing by `friction` each second | When its speed drops under `threshold` |
| `physics` | A spring and a coast as one; its handle's `setTarget` and `setVelocity` change it mid-flight | When it settles |
| `loop` | One child animation after another, started by a factory | After `count` passes |
| `stagger` | One animation per item, each started a delay after the last | When every item's has ended |

`tweenLoop` is `loop` over a tween, run forward, backward, or both by turns. A spring has no duration: it runs
until it lands, so it can start from any speed, as the readout's must when you move the slider mid-flight. The
panel's motion has a set length and a shape, which is a tween's job.

The four that move a value themselves take it in one of two forms. Given `onTick`, a primitive hands each frame's value
to that function and writes nothing. Given a `target`, it moves the target, which is what the rest of this chapter is
about and what the example does. [Primitives](reference/08-motion/02-the-animator.md#primitives) has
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
shows its committed value plus every running animation's offset. So Committed jumps the moment the slider moves: it is
the spring's destination, written before the spring has moved at all.

It is also why animations on one target combine. The panel's openness, 0 folded and 1 open, is a target the kit's
`SidebarPanel` makes. It hands the target to its `easeFold` with the end each fold goes to, and the example tweens it
there:

```tsx
--8<-- "stoat/src/steps/41-motion/Motion.tsx:ease-panel"
```

Press the title while it is opening, and the second tween writes 0 while the first is still carrying what it has left
toward 1. The panel shows both offsets, so it slows, turns, and folds, with no jump and no restart. A tween starts
from the committed value unless given `from`, so nothing jumps as it starts either.

**Interrupting.** The other choice is to have the new animation replace the old. An animation started with a
`cancelKey` that a running one holds interrupts it: the older one writes where it stood as the committed value and is
retired, and the newer one starts from the value on screen. A spring that interrupts another on the same target, given
no `velocity` of its own, also starts at the velocity it interrupted, so dragging the slider mid-flight bends the
readout's path rather than stopping it dead. A tween carries no velocity. The readout's springs share one key, and each
readout has its own, so a second one on the same animator would leave this one's springs alone.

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

An animation always writes where it is going. To show a value and write nothing, as Chapter 14's previews do for a
scene, use a **hold**, which stands in for a target's committed value until it is released.
`animator.hold({ target, value })` answers a handle, and `value` may be a function, read each frame. `axes` holds
part of a target, such as `['y']` of a point, and leaves the rest to the committed value.

A hold has a `weight` from 0 to 1, and several holds on one target mix by weight as alternatives. Its `composite`
changes that: `'replace'` covers the holds before it, and `'add'` adds its value on top of theirs.

Because a destination is in the committed value already, a hold covers an animation's move to it: a hold at weight
1 hides the move, and one at weight `w` lets `1 - w` of it show. What is not in the committed value, such as a
coast or the distance a tween's `from` started away, shows on top of every hold. The example has no hold;
[Holds](reference/08-motion/03-targets-and-holds.md#holds) has the folding rules.

## Leaving

However an animation is stopped, the value on screen stays put. Cancel, `cancelKey`, `cancelAll`, an interrupt, and
`target.stop()` all write where the animation stood as the committed value, and a hold's `release()` does the same with
what it showed. Only `stop({ commit: false })` and `release({ commit: false })` let a target fall back to the committed
value it had, for code that has written that value itself mid-flight.

Stop in the example is `cancelKey` on the readout's own key, so both figures land on one number. The readout adds one
rule of its own: a spring stopped after it has overshot an end of the slider commits that end, since the slider cannot
hold a value past it.

## Many values

A target for each value costs a read for each, which adds up for thousands of particles or dots.
`createTargetTable({ axes })` keeps many like values as rows of numbers in flat arrays. Each row is a target that
tweens, springs, coasts, and holds like any other, and after each frame every row's shown value is in the table's
`shown` array, filled in one pass. `animator.holdRows` holds many rows at values and weights written into arrays,
as one animation. [Target tables](reference/08-motion/03-targets-and-holds.md#target-tables) has the members.

## Elements

The readout renders its component on every frame it moves. For motion CSS can show, that is more than you need.
`createElementTarget({ element, value, style })` is a target shown as an element's inline style: `style` turns a
value into CSS properties, and the target writes them each frame. Write a number from 0 to 1 as a custom property, and
the stylesheet can multiply it into a width, a height, or a color. The panel works the same way. Its target writes the
openness on the panel, and the kit's stylesheet clips the body to that share of its height, so no component renders
while the panel moves.

An animation on an element target given `compositor: 'auto'` may be handed to `Element.animate` and play on the
browser's compositor, off the main thread. It is handed off only where it runs alone on its target, has no
`onTick`, and its CSS names only `transform`, `translate`, `rotate`, `scale`, and `opacity`. So a drawer that
slides in by `transform` can go, and one that grows by its height stays on the main thread, or throws under
`'require'`. The default is `'off'`: a handed-off run is sampled whole before it starts, and past a few thousand
elements the compositor can be the slower path. [Element targets and the
compositor](reference/08-motion/03-targets-and-holds.md#element-targets-and-the-compositor) has the rules for a
hand-off and for taking a run back.

## The kernel underneath

The values move in **blits** (`@msb235/blits`), the animation kernel that weasel's timing is built on. Each tween and
spring is a blits **voice**, cued on a **mix** that sums every voice on one subject, so a target's offsets add inside
blits. A spring's landing, its velocity, and the hand-over of an interrupted spring's voices to the new one are blits'
too, as are the easing curves and a clock's time. Chapter 16's pan inertia is a blits glide, run by the view rather
than by an animator.

The animator keeps the rest: the table of animations with their ids, keys, and events, its own clock with its pause
and time scale, the frame loop, loops and staggers, and holds. The two meet at the frame: weasel decides when
frames happen, and blits answers what is due on each. [blits
underneath](reference/08-motion/02-the-animator.md#blits-underneath) lists which side owns what.

## The example

What the app draws is the slider and Stop, the two figures, and the panel:

```tsx
--8<-- "stoat/src/steps/41-motion/Motion.tsx:motion-bars"
```

The kit's `SidebarPanel` folds at once unless given `easeFold`, which starts the animation of each fold. The panel
does the rest: it keeps its body mounted until the fold ends, makes it `inert` from the moment it starts to fold,
so nothing in it takes focus on the way, and folds at once for a reader who has asked for less motion. A change of
spring preset applies to the next spring.

## Testing the step

```tsx
--8<-- "stoat/src/steps/41-motion/Motion.browser.test.tsx"
```

These run in real time, so they assert directions and end states rather than durations. The panel passes through a
height between folded and open. Committed reaches the slider's end at once, and Shown gets there later. Moving the
slider back while Shown climbs draws a higher value next, not a jump. Stop leaves both figures on the number that
showed, or on the slider's end when a Wobbly spring is caught past it. A test of your own that needs exact times can
step them, through `useAnimator`'s `now` and `requestFrame` options.
