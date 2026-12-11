# animator.timeline review

Reviewed Weasel `main` at `ecafe00e0e9eb96be2e8d2c5fc775d49df311454`.

## Pass 1

Reviewed event booking and firing, clip encoding and binding, timeline registration and playback, nested clocks and ranges, track sampling and holds, and test fixtures. One finding from static inspection.

### Medium — One failing track setter can strand holds on other timeline targets

`packages/animator/src/timeline/trackHolds.ts:205` releases the active holds in order. A release commits through the target's setter, which can throw. The loop exits on that error and skips subsequent holds. Timeline teardown has already retired the timeline entry, so later targets can retain the timeline's sampled values with no further frame to release them.
