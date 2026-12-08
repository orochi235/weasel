# gestures_1 — Codex single pass

Reviewed Weasel main at 41b79be53fe0747c2bb511a86edd4a503f632ad3. Static review covered route parsing and formatting, modifier normalization, gesture descriptors, key arguments, conversion to runtime specs, and route descriptions.

## An any-channel idle route is described as permitting an engaged tool

Low severity. Confirmed by source inspection in `packages/gestures/src/grammar/describeRoute.ts` at `phaseAtomParts` and `packages/gestures/src/ui/match.ts` at `matchPhaseAtom`. The grammar demo describes a wildcard-channel initial route as firing while “any tool is idle.” The matcher requires that no channel be engaged. With one idle tool and another engaged, the prose suggests the gesture can fire, but the matcher rejects it. The description should express the all-channels condition for this phase.
