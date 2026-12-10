# devtools single-pass review

Reviewed the Devtools panel area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Panel selection, query lifecycle, polling, history following, and presentation | 1 |

## DEVTOOLS-01 · P3 · A synchronous polling error can freeze a panel's readout

At `packages/devtools/src/hooks.ts:83`, the polling hook invokes the callback before requesting its next frame. If the callback throws synchronously, the request is skipped. The hook still appears enabled, but the readout can stop updating until the poll is restarted.

Static review only. Stopped after one pass.
