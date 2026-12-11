# animator.engine_5 — Codex single pass

Reviewed Weasel main at 8ae91537ceade8d22f17bf42201d4db12559feae. Static review of animation registration, scheduling, timers, spring voices, target reads, and voice clocks.

## Failed animation registration can retain an empty voice clock

`packages/animator/src/engine/table.ts:105` stops the incoming animation's voice if interrupting the prior animation throws. Stopping the voice unlinks it from the clock, but keeps the clock object for later readers. Since the incoming animation never reaches the roster, its usual removal path never releases that clock. Repeated failed registrations can retain one clock per failure until the animator itself is discarded. Release the unregistered animation's clock after stopping its voice.
