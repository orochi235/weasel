## CSS moves a time-zero jump after the start of the clip
- where: packages/svg/src/animate/css.ts:77 (offsetsOf)
- scenario: An opacity track has keys (0 ms, 0), (0 ms, 1), and (1000 ms, 1). The last key at 0 ms is the state at the start, but CSS writes opacity 0 at 0% and moves opacity 1 to 0.0001%. Backwards fill and a seek to the start show the wrong opacity.
- evidence: read
- severity: low
- fix:
- size: function
- cause: duplicate initial keys are always spread forwards
- confidence: sure

## SMIL drops an easing when a numeric attribute uses unit-bearing values
- where: packages/svg/src/animate/lerpFor.ts:7 (lerpFor)
- scenario: Animate stroke-width from '2px' to '8px' with easeOutBounce. SMIL accepts both lengths, but spanPoints cannot interpolate them to generate the bounce keys and emits a linear tween. The bounds calculation also misses interpolated overshoot for length strings.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: interpolation only handles numeric primitives, arrays, and path data
- confidence: sure

## A late eased trim crossing changes the dash length throughout the span
- where: packages/svg/src/animate/dashLowering.ts:112 (changes)
- scenario: Hold the end at 0.99 and animate the start from 0 to 1 with ease-in. The trim is visible at every interior probe but empty at the final key. The code preserves the full span easing and interpolates the dash length from 0.99 to 0, losing the crossing and the time the dash should spend off the path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eased crossing detection compares interior probes only with whether either endpoint is visible
- confidence: sure

## Unsupported trim removal shortens the timing of unrelated animations
- where: packages/svg/src/animate/plan.ts:150 (planClip)
- scenario: Omit clip.duration, animate opacity through 500 ms, and put a trim key at 2000 ms on a strokeless path. The trim is rejected before duration is inferred, so the opacity starts its next loop after 500 ms instead of holding for the rest of the original 2000 ms pass. A rejected d track similarly shortens the pass.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: duration inferred after discarding tracks
- confidence: sure

## Animated text word spacing can push ink outside the automatic viewBox
- where: packages/svg/src/animate/framing.ts:20 (FONT_PROPS)
- scenario: Animate a live text node containing several words from 0 to 30 px of word-spacing. Both writers accept the track, but a document without an explicit viewBox retains its rest bounds and crops the words pushed to the right.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/grownLines.ts
- size: function
- cause: animated ink bounds omit word-spacing
- confidence: sure

## An indefinite clip is exported as a finite animation
- where: packages/svg/src/animate/plan.ts:150 (planClip)
- scenario: A saved Clip with duration null and opacity keys at 0 and 500 ms plays on an unbounded clock and holds the last value. Export interprets null as omitted duration and reports a 500 ms pass. With loop true the export restarts every 500 ms, while a clock with an infinite pass never reaches a second pass.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: null and omitted duration use the same fallback
- confidence: sure

## Animated additive tracks replace the underlying SVG value
- where: packages/svg/src/animate/plan.ts:180 (planClip)
- scenario: A path with base stroke-width 5 receives a composite add track whose width keys are 0 and 3. Export animates width from 0 to 3 instead of 5 to 8, and gives no warning that compositing was dropped.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/css.ts, packages/svg/src/animate/smil.ts
- size: design
- cause: plan discards sampled track composition
- confidence: sure

## An overshooting trim can briefly draw a second dash
- where: packages/svg/src/animate/dashLowering.ts:72 (gapOf)
- scenario: Animate the start from -0.10 to 0.70 and the end from 0.01 to 0.81 with the same easeInBack. The span keeps the original easing since its length stays 0.11. The end briefly goes below zero, but the gap was sized from the keyed ends alone. When the end reaches -0.06, the next dash starts at about 0.94 and paints a fragment at the far end of the path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dash gap ignores extrema between moments
- confidence: sure

## Out-of-range CSS linear easing offsets produce invalid SMIL key times
- where: packages/svg/src/animate/smil.ts:37 (spanPoints)
- scenario: Export an opacity tween whose easing comes from CSS linear(0 -20%, 1 120%). Both percentages are valid CSS linear easing stops. The SMIL writer puts points at negative time and past the end of the pass, and then appends the endpoint after the latter. The resulting keyTimes are outside 0..1 and out of order, so the animation is invalid.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/easing.ts, packages/svg/src/animate/keysThrough.ts
- size: function
- cause: expanded breakpoints are emitted without clipping the easing domain
- confidence: sure

## Trim keys wholly after the clip still remove the path's static trim
- where: packages/svg/src/animate/plan.ts:268 (withTrimsAsDashes)
- scenario: Export a path with a static end trim of 0.5 and a 500 ms clip whose only trim.end key is at 1000 ms. The planner warns that both replacement dash tracks have no key before the clip ends and skips them. The original trim has already been removed from the node, so the whole stroke is visible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: node stroke is rewritten before checking which lowered tracks survive planning
- confidence: sure

## Automatic framing crops a miter formed between path morph keys
- where: packages/svg/src/animate/framing.ts:85 (sweptBox)
- scenario: Morph a width-2 miter-joined stroke with miter limit 10 from M0 0 L10 0 L0 -10 to M0 0 L10 0 L0 10. When the last point is near (0,3), the sharper intermediate corner at (10,0) extends to about x=17. The keyed corners extend only to about x=12.4, and the swept box adds just half the stroke width to the centerline box. The default viewBox clips the intermediate corner.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: swept stroke bounds account for cap reach but omit miter reach
- confidence: sure

## SMIL stair-step lowering can exhaust memory on an imported accumulating animation
- where: packages/svg/src/animate/easing.ts:57 (staircase)
- scenario: Import a SMIL numeric animation with dur="1s", repeatCount="indefinite", and accumulate="sum". The importer's stairOf emits a sampled additive track with a billion steps to represent its long-running staircase. Exporting that clip to SMIL expands that track into roughly two billion point objects before it writes any markup.
- evidence: read
- severity: high
- fix: packages/svg/src/animate/smil.ts, packages/svg/src/animate/plan.ts
- size: design
- cause: explicit step expansion scales directly with the decoded repeat count
- confidence: sure

## Cutting a CSS fill tween before its final key removes the color transition
- where: packages/svg/src/animate/cutKeys.ts:16 (cuttable)
- scenario: Export a 500 ms clip whose fill keys are 'red' at 0 ms and 'blue' at 1000 ms. CSS can interpolate both keywords. The cutter treats them as a hold and inserts 'red' at 500 ms, so the SVG stays red for the entire pass instead of reaching the tween's halfway color.
- evidence: read
- severity: medium
- fix: packages/svg/src/animate/lerpFor.ts
- size: function
- cause: cut assumes colors written as strings are discrete
- confidence: sure

## Files read

packages/svg/src/animate/css.ts
packages/svg/src/animate/cutKeys.ts
packages/svg/src/animate/dashLowering.ts
packages/svg/src/animate/easing.ts
packages/svg/src/animate/framing.ts
packages/svg/src/animate/grownLines.ts
packages/svg/src/animate/index.ts
packages/svg/src/animate/keysThrough.ts
packages/svg/src/animate/lerpFor.ts
packages/svg/src/animate/plan.ts
packages/svg/src/animate/reach.ts
packages/svg/src/animate/smil.ts
packages/svg/src/animate/trim.ts

<!-- done: 13 findings, files read: 13 -->
