## Per-keyframe animation composition has no effect
- where: packages/svg/src/cssAnimation/cssKeyframes.ts:60 (stopsOf)
- scenario: A rect with base opacity .2 runs an animation whose endpoints set `animation-composition: add; opacity: .5`. The parser retains composition as a separate property, but neither opacity stop carries it. With default animation-level composition the clip shows .5 instead of .7.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssAnimation.ts, packages/svg/src/cssAnimation/cssKeys.ts
- size: design
- cause: composition detached from property stops
- confidence: sure

## An invalid transform function argument can erase a valid fallback declaration
- where: packages/svg/src/cssAnimation/cssPlacementSyntax.ts:33 (computed)
- scenario: A rect declares `transform: translateX(20px); transform: translateX(foo())`. CSS rejects the second transform and moves the rect 20 px. The placement grammar treats any argument containing an opening parenthesis as a computed length, so the cascade takes the second declaration and the transform reader draws the rect unmoved.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked function token accepted as typed math
- confidence: sure

## An explicit auto animation duration leaves the previous duration in force
- where: packages/svg/src/cssAnimation/cssTiming.ts:153 (READERS)
- scenario: A rule declares `animation: fade 1s linear forwards; animation-duration: auto` with the default time-based timeline. CSS uses zero duration and applies the ending fill immediately. The import drops the valid longhand as invalid and plays the full one-second fade.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssAnimationList.ts
- size: function
- cause: duration grammar only accepts time tokens
- confidence: sure

## Nested fill-box transforms can make import effectively hang
- where: packages/svg/src/cssAnimation/cssUserBox.ts:67 (measureChild)
- scenario: About 25 nested groups each set `transform-box: fill-box; transform-origin: center; transform: rotate(1deg)`, with a rect at the bottom. Measuring each child first calls its transform, which starts a fresh bounding-box walk through that child's descendants, then measures those same descendants again. This doubles the work at each level. The element budget is fresh in every nested measurement and does not bound the total.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssGeometry.ts, packages/svg/src/cssAnimation/cssTransformBox.ts
- size: design
- cause: recursive reference-box measurements repeat subtree walks
- confidence: sure

## A symbol's own fill-box transform cannot measure the symbol
- where: packages/svg/src/cssAnimation/cssUserBox.ts:76 (measure)
- scenario: A `<use>` draws a symbol containing a 20-unit-wide rect. The symbol sets `transform-box:fill-box; transform:translateX(50%)`. The symbol drawing path calls its transform in the use instance, where its children are drawable. The box walker has no symbol branch when starting at the symbol, so it returns no box and the rect is drawn without the 10-unit move.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: direct symbol measurement omits its children
- confidence: sure

## A percentage transform is locked to the unanimated fill box
- where: packages/svg/src/cssAnimation/cssAnimation.ts:101 (transformMoved)
- scenario: A 20-unit-wide rect has `transform-box:fill-box` and animates both width from 20 to 40 and transform from `translateX(50%)` to `translateX(100%)` in the same keyframes. At 100% with forwards fill, the rect should translate 40 units. The importer resolves both percentages against the original 20-unit box when it reads the keyframes, then plays the width track independently.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssTransformList.ts, packages/svg/src/cssAnimation/cssTransformTrack.ts
- size: design
- cause: relative transforms resolved before animated geometry
- confidence: sure

## A child animation ages while its parent has display none
- where: packages/svg/src/cssAnimation/cssDisplayed.ts:15 (undisplayedAmong)
- scenario: A group starts at `display:none` and has a display animation that begins showing it at one second. Its rect has a two-second opacity animation with no delay. CSS starts the rect's animation when the group is shown. The import keeps the group because it has a display track, then lays out the rect's opacity starting at clip time zero, so the rect appears partway through its fade.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssAnimation.ts, packages/svg/src/cssAnimation/cssStack.ts
- size: design
- cause: animated ancestor display treated as static reachability
- confidence: likely

## A to-only fill animation from none shows its final color for the whole run
- where: packages/svg/src/cssAnimation/cssAnimation.ts:65 (valuesMoved)
- scenario: A rect with `fill="none"` runs a one-second linear animation with only `to { fill: red }`. The underlying paint cannot be encoded by the color reader, so the importer omits the start endpoint and creates a constant red track. The browser keeps the underlying none until the discrete transition reaches halfway.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssKeys.ts, packages/svg/src/cssAnimation/cssStack.ts
- size: design
- cause: missing underlying representation drops synthesized endpoint
- confidence: sure

## Seeking before a delayed finite repeat can leave its ending fill on the target
- where: packages/svg/src/cssAnimation/cssStack.ts:122 (waitsFirst)
- scenario: A rect with opacity .7 runs a one-second fade from 0 to 1, five times, with a one-second delay and forwards fill. Another track extends the clip beyond six seconds. Play or seek past six seconds so Animator commits the final opacity, then seek into the initial delay. The loop is outside its window, the sampled tail has no keys there, and no key restores .7. The rect stays at opacity 1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: looped run omits pre-delay base track
- confidence: sure

## A replacement animation's missing endpoint ignores the animation underneath it
- where: packages/svg/src/cssAnimation/cssAnimation.ts:65 (valuesMoved)
- scenario: A rect with static opacity 1 runs `base 1s linear both, fade 1s linear both`. The base animation holds opacity .2 throughout. The fade has only `to { opacity: .8 }` and default replacement composition. Its synthesized start should take the underlying animated opacity .2, producing .5 halfway through. The import inserts static opacity 1 and prunes the covered base, producing .9.
- evidence: read
- severity: medium
- fix: packages/svg/src/cssAnimation/cssStack.ts, packages/svg/src/cssAnimation/cssKeys.ts
- size: design
- cause: synthesized replacement endpoints use static underlying values
- confidence: sure

## An invalid CSS d shape can restore the presentation attribute over a valid CSS path
- where: packages/svg/src/cssAnimation/cssPlacementSyntax.ts:75 (isPathValue)
- scenario: A path has an SVG `d` attribute and CSS declarations `d: path("M0 0 L20 0"); d: circle(10px)`. CSS drops `circle()` because it is not a value of `d`. The importer accepts it as a computed value, then the geometry reader cannot read it and falls back to the SVG attribute, losing the valid CSS path.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: path grammar accepts arbitrary functions
- confidence: sure

## Files read

packages/svg/src/cssAnimation/cssAnimation.ts
packages/svg/src/cssAnimation/cssAnimationList.ts
packages/svg/src/cssAnimation/cssDisplayed.ts
packages/svg/src/cssAnimation/cssGeometry.ts
packages/svg/src/cssAnimation/cssKeyframes.ts
packages/svg/src/cssAnimation/cssKeys.ts
packages/svg/src/cssAnimation/cssPass.ts
packages/svg/src/cssAnimation/cssPathValue.ts
packages/svg/src/cssAnimation/cssPlacementSyntax.ts
packages/svg/src/cssAnimation/cssStack.ts
packages/svg/src/cssAnimation/cssTiming.ts
packages/svg/src/cssAnimation/cssTransformBox.ts
packages/svg/src/cssAnimation/cssTransformList.ts
packages/svg/src/cssAnimation/cssTransformTrack.ts
packages/svg/src/cssAnimation/cssUserBox.ts
<!-- done: 11 findings, files read: 15 -->
