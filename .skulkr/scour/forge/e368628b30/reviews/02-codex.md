# forge — Codex single pass

Reviewed Weasel main at 715578b34c78ab2674f9d07578e2061260c1bc47. Static review covered story loading, config and argument controls, share links, and the story test harness.

## Share links lose explicit null values for JSON knobs

Low severity. Confirmed by source inspection in `packages/forge/src/route/url.ts:117`. A generic JSON knob can decode the JSON literal null, but encoding skips null. For a JSON knob whose default is a scalar such as true, explicitly setting it to null produces no query parameter. Opening the generated link restores the default instead of the shared value. The generic JSON codec should encode the null value it can read.
