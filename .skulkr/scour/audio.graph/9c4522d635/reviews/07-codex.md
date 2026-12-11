# audio.graph single-pass review

Reviewed the thirteen files in this Skulkr area at Weasel main commit `de0cefd2b21863013c47074631217af414c4082a`.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Graph edits, fade and transport lifecycle, source wrappers, and validation | 1 |

## AUDIOGRAPH-01 · P3 · A failed audio connection can leave an open edge without a fader

The graph appends an edge before wiring it at `packages/audio/src/graph/edits.ts:154`. Wiring marks the edge open before the audio nodes connect at line 77. If creating the fader throws, the edge stays in the graph with no fader. A later settlement check assumes every open edge has one, and disconnect uses the same assumption. This can turn a connection error into further errors during recovery.

Static review only. Stopped after one pass.
