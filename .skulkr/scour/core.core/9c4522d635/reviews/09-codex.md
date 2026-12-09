# core.core single-pass review

Reviewed the 27 files in the Skulkr area manifest at Weasel main commit `8555c85eec15ffd0028741c5241fad5fc471bfc9`, using committed source.

| Pass | Focus | New findings |
| --- | --- | ---: |
| 1 | Scene streaming and edit history, persistence, selection adapters, device and stylus hooks | 1 |

## CORE-01 · P2 · A layer change can disappear when a streamed cell unloads

`packages/core/src/core/stream/streamScene.ts:88` adopts nodes touched by pose, data, reparent, and removal edits. A recorded `scene.setLayer` edit does not appear in any of these sets. Load a streamed root, change its layer with `scene.setLayer`, pan far enough to evict the cell, and return. The stream can remove the edited node on eviction and reload it from the source with its old layer. The stream's documented contract is that a recorded edit keeps the node in the document, so the layer and the target of its history entry should survive eviction.

Evidence is from tracing the recorded layer op, the edit summary, and the stream's adoption, eviction, and reload paths. No tests ran. Stopped after the requested single pass.
