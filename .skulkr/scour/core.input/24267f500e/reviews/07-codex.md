# core_2 single-pass review

Reviewed the core partition at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`. The manifest contains thirty files.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Input state, pointer publication, tool contributions, layout helpers, and test support | 1 |

## CORE2-01 · P3 · Movement by one pointer can prevent another pointer's outside release from clearing the published position

The pointer publisher keeps one outside flag for all pointer IDs at `packages/core/src/input/usePublishPointer.ts:49`. Any move on the element clears that flag. If one held pointer leaves, another pointer moves inside, and the first then moves outside again via the document listener, the outside coordinates are published without restoring the flag. Releasing the outside pointer can then leave those coordinates visible to subscribers because release cleanup is gated on the flag.

Static review only. Stopped after one pass.
