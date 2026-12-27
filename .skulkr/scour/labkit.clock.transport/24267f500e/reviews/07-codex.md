## Moving a forward-only HeldClock publishes intermediate simulation frames
- where: packages/labkit/src/clock/HeldClock.tsx:143 (createHeldKeeper.keep)
- scenario: Mount a held clock at 300 ms with seekable: false and step: 100, then change at to 700 ms with a useClockFrame listener already mounted. The keeper calls place on the published handle, so runTo invokes the listener at intermediate times and the passive sync invokes it again at 700. The held component promises one sync per held time and the simulated frames are supposed to be unshown. A renderer or measurement listener observes those intermediate states.
- evidence: read
- severity: medium
- fix: packages/labkit/src/clock/runTo.ts, packages/clock/src/sync.ts
- size: design
- cause: simulation uses the published frame emitter
- confidence: sure

## A retained HeldClock can miss the requested time when seeking back through a mix
- where: packages/labkit/src/clock/HeldClock.tsx:138 (createHeldKeeper.take)
- scenario: Use a seekable clock with a blits mix and an explicit short keep window, hold it late in a long run, then change at back to zero after the transport's history horizon has advanced. The keeper decides that any seekable clock can reach the target and calls seek on it, which clamps to the horizon. A fresh held clock can open at zero.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seekability treated as unrestricted history
- confidence: likely

## A live held mix retains every subject read at an unchanged time
- where: packages/labkit/src/clock/heldMix.ts:57 (createReaders.note)
- scenario: Keep a HeldClock at 500 ms while a selection or search switches the subject its mix probes. Extend the stepped-patch reader from heldMix.test.tsx to switch subject IDs without changing at. The current-time set never rolls over, so every previously selected ID stays followed. Each newly needed stepped subject can replay the run with every previous subject, increasing both memory and replay work for a single view.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: subject lifetime tied to timestamp changes
- confidence: sure

## Seeking progressively later in an endless held mix grows retained history without limit
- where: packages/labkit/src/clock/heldMix.ts:84 (open)
- scenario: Declare a stepped forward-only blits mix with loop: true and a finite keep window, and move a HeldClock forward as an elapsed-time slider or preview advances. Once a child probes its mix at each requested time, cover extends the run and the hard-coded infinite history retains snapshots from every step since opening, even when there is only one view. The caller's finite history setting cannot bound memory in this mode.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: infinite snapshot retention over an unbounded run
- confidence: sure

## Changing a held clock's mix factory can leave the old configuration active indefinitely
- where: packages/labkit/src/clock/HeldClock.tsx:152 (sameDeclaration)
- scenario: Render a HeldClock or ClockFrames with a mix factory that captures a configurable spring strength, then change that strength and supply the new factory with the same clock timing fields. openingShape compares only the presence of a mix, so useDeclared retains the previous spec and useSource retains the previous run. Every held pose still uses the original strength.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: factory presence used as source identity
- confidence: sure

## Changing frame spacing indefinitely accumulates dead view references
- where: packages/labkit/src/clock/heldMix.ts:53 (createReaders.add)
- scenario: In ClockFrames for a long run, vary every while the child reads the same stepped subject at each frame. Each newly mounted frame adds a WeakRef to the same source's set. Dead entries are removed only by subjects(), which runs when a new stepped subject requires replay. With one subject throughout, old reference wrappers accumulate even after the old views are collected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: weak-reference pruning gated on a new subject
- confidence: sure

## Choosing a speed while a backward ramp starts from rest sends the clock forward
- where: packages/labkit/src/clock/transportControl.ts:75 (transportControl.going)
- scenario: Pause a seekable clock mid-run with its held direction forward. Start clock.ramp(-1, 500), then choose speed 2 before the first advancing sync. The clock is ramping so setSpeed changes its active rate, but going falls back to the forward hold because the sampled rate is still zero. The rate becomes +2 even though the speed action is supposed to preserve direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: zero-rate ramp direction ignored
- confidence: sure

## An old replay timer can fire early after a second finish
- where: packages/labkit/src/clock/TrialTransport.tsx:55 (TrialTransport)
- scenario: With replay={3000}, wait 2500 ms after a run ends, then programmatically seek away and back to its end in one event, or restart and run a nonseekable clock back to its end synchronously. React can observe only the final due=true, so the original timer stays armed. Its callback sees an eligible clock and replays after 500 ms at the new finish, instead of the requested 3000 ms.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: timer keyed by eligibility instead of the finish transition
- confidence: sure

## Reaching a stored playhead can write the position twice
- where: packages/labkit/src/clock/recordPlayhead.ts:40 (recordPlayhead)
- scenario: Reopen a trial waiting for a saved position and grow its duration so it reaches that position. restorePosition's earlier clock subscriber releases the hold and calls write. The regular recorder subscriber then sees pending() return null and calls write again for the same notification. The trial store replaces its record and notifies subscribers on both writes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: overlapping restore-completion and clock-change writes
- confidence: sure

## Reopening a waiting clock can reinterpret its saved position using a runtime duration
- where: packages/labkit/src/clock/carriedPosition.ts:62 (carriedPosition)
- scenario: Save elapsed 1750 in pass 1 of a two-pass clock with 1000 ms passes. Reopen with 500 ms passes so it waits, set clock.duration to 600 while it still waits, then change step to reopen the handle while keeping the declared duration. The carried position has measured: 1000 and duration: 600. The hold interprets the saved elapsed using duration before measured, so it records the end of a 600 ms pass as the source position. Growing the new clock to 1000 ms passes then restores at 1600 instead of 1750.
- evidence: read
- severity: medium
- fix: packages/clock/src/hold.ts
- size: design
- cause: runtime duration overrides the saved position's measurement
- confidence: sure

## Files read

packages/labkit/src/clock/ClockFrames.stories.less
packages/labkit/src/clock/ClockFrames.stories.tsx
packages/labkit/src/clock/HeldClock.tsx
packages/labkit/src/clock/TrialTransport.tsx
packages/labkit/src/clock/carriedPosition.ts
packages/labkit/src/clock/contexts.ts
packages/labkit/src/clock/heldMix.ts
packages/labkit/src/clock/hooks.ts
packages/labkit/src/clock/index.ts
packages/labkit/src/clock/recordPlayhead.ts
packages/labkit/src/clock/runTo.ts
packages/labkit/src/clock/transportControl.ts

<!-- done: 10 findings, files read: 12 -->
