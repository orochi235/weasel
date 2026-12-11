# clock single-pass review

Reviewed the clock area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`. The manifest contains thirteen files.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Clock positioning, run and hold state, and visibility-driven scheduling | 1 |

## CLOCK-01 · P3 · A sleeping clock can miss a target replacement that passes through null

The visibility loop treats an unresolved target as visible, but the sleeping watcher at `packages/clock/src/useClockLoop.ts:123` only wakes for a new element and only keeps polling while a playing clock is still out of sight. If the last offscreen target disappears before its replacement mounts, the check sees neither condition and stops. The replacement is never observed, so the clock can stay frozen until an unrelated wake event.

Static review only. Stopped after one pass.
